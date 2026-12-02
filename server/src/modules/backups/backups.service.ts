import fs from 'node:fs/promises';
import { conflict, HttpError, notFound } from '../../core/http-error';
import { settingsRepository } from '../settings';
import { dumpTo, looksLikeDump, migrate, restoreFrom } from './backups.dump';
import { maintenance } from './backups.maintenance';
import { backupsRepository } from './backups.repository';
import { sign, verify, type BackupKind, type BackupMeta } from './backups.signature';
import { backupsStorage, type BackupFile } from './backups.storage';

/*
 * Резервні копії бази (ADR-0028). Одна операція за раз: дві копії чи копія під час відновлення
 * лише заважали б одна одній. Відновлення — завжди після свіжої копії «Перед відновленням».
 */

let busy: 'create' | 'restore' | null = null;

async function exclusive<T>(what: 'create' | 'restore', fn: () => Promise<T>): Promise<T> {
  if (busy) throw conflict(busy === 'restore' ? 'backup_restoring' : 'backup_busy');
  busy = what;
  try {
    return await fn();
  } finally {
    busy = null;
  }
}

async function createUnlocked(kind: BackupKind, by: string | null): Promise<BackupFile> {
  await backupsStorage.ensure();
  const now = new Date();
  const name = await backupsStorage.freeName(kind, now);
  const part = backupsStorage.partOf(name);
  try {
    await dumpTo(part);
    if (!(await looksLikeDump(part))) throw new Error('backup: dump is empty or broken');
    const meta: BackupMeta = { kind, at: now.toISOString(), by };
    await sign(part, meta);
    await fs.rename(part, backupsStorage.pathOf(name));
  } finally {
    await fs.rm(part, { force: true });
  }
  await backupsStorage.mirrorFiles();
  await backupsStorage.rotate();
  const made = (await backupsStorage.list()).find((b) => b.name === name);
  if (!made) throw new Error('backup: just made copy is missing');
  return made;
}

export const backupsService = {
  list: () => backupsStorage.list(),

  create: (kind: BackupKind, by: string | null) => exclusive('create', () => createUnlocked(kind, by)),

  /** Шлях до копії для завантаження; ім'я — лише з тих, що є в теці */
  async fileOf(name: string): Promise<string> {
    if (!backupsStorage.isName(name)) throw notFound();
    const file = backupsStorage.pathOf(name);
    await fs.access(file).catch(() => {
      throw notFound();
    });
    return file;
  },

  /**
   * Файл від людини стає копією «З файлу», лише якщо це справжня копія цього сервера:
   * підпис збігається, gzip цілий і всередині дамп PostgreSQL. Інакше файл видаляється.
   */
  async accept(tempFile: string): Promise<BackupFile & { original: BackupMeta }> {
    try {
      const original = await verify(tempFile);
      if (!original) throw new HttpError(422, 'backup_not_ours');
      if (!(await looksLikeDump(tempFile))) throw new HttpError(422, 'backup_broken');
      const name = await backupsStorage.freeName('uploaded');
      await fs.rename(tempFile, backupsStorage.pathOf(name));
      const saved = (await backupsStorage.list()).find((b) => b.name === name);
      if (!saved) throw new Error('backup: accepted copy is missing');
      return { ...saved, original };
    } finally {
      await fs.rm(tempFile, { force: true });
    }
  },

  /**
   * Відновлення: свіжа копія → «обслуговування» (усі інші запити отримують 503) → psql однією транзакцією
   * → міграції → журнал дій, зроблений після копії, і запис про саме відновлення → файли шаблонів. Після цього процес треба перезапустити: кеші в пам'яті належать старій базі.
   */
  restore: (name: string, actor: { id: string; fullName: string }) =>
    exclusive('restore', async () => {
      const by = actor.fullName;
      const file = await backupsService.fileOf(name);
      if (!(await looksLikeDump(file))) throw new HttpError(422, 'backup_broken');
      const safety = await createUnlocked('pre-restore', by);
      maintenance.begin();
      try {
        await restoreFrom(file);
      } catch (err) {
        maintenance.end();
        console.error('[backups] restore failed, database unchanged:', err);
        throw new HttpError(500, 'backup_restore_failed');
      }
      // з цієї миті база вже інша: навіть якщо далі щось впаде, обслуговування знімає лише перезапуск
      await migrate().catch((err: unknown) => {
        console.error('[backups] restored, but migrate deploy failed — app stays in maintenance:', err);
        throw new HttpError(500, 'backup_migrate_failed');
      });
      await backupsRepository.mergeJournal({
        actor,
        area: 'BACKUPS',
        action: 'restore',
        target: { id: name, name },
        changes: [{ field: 'safety', from: null, to: safety.name }],
      });
      await backupsStorage.restoreFiles();
      return { restored: name, safety: safety.name };
    }),

  /** «Остання вдала копія» для Моніторингу (ADR-0024) — лише коли щоденна копія вдалась повністю, разом із відправкою поза сервер */
  markDailyOk: (at = new Date()) => settingsRepository.put('backup.lastOk', at.toISOString()),
};

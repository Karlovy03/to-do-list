import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../../core/config';
import { kyivStamp } from '../../core/time';
import { readMeta, type BackupKind, type BackupMeta } from './backups.signature';

/*
 * Тека копій (ADR-0028) — єдине місце, що торкається її файлів.
 * Ім'я копії — kontrol-<дата>_<час>[-<вид>].sql.gz; старі копії backup.sh (без виду) — щоденні.
 * Ім'я від людини сюди не потрапляє: лише ті, що пройшли NAME, тож обхід шляхів неможливий.
 */

const NAME = /^kontrol-(\d{4}-\d{2}-\d{2}_\d{4,6})(?:-(daily|manual|pre-deploy|pre-restore|uploaded))?\.sql\.gz$/;
const FILE_KEY = /^[a-f0-9]{32}$/;
const STALE_MS = 24 * 3600_000;

export type BackupFile = {
  name: string;
  kind: BackupKind;
  createdAt: Date;
  size: number;
  meta: BackupMeta | null;
};

const root = () => config.backupsDir;
const mirror = () => path.join(root(), 'files');
const tmp = () => path.join(root(), 'tmp');

export const backupsStorage = {
  ensure: () => fs.mkdir(tmp(), { recursive: true }),
  tempDir: tmp,

  isName: (name: string) => NAME.test(name),

  pathOf(name: string) {
    if (!NAME.test(name)) throw new Error('backups: bad name');
    return path.join(root(), name);
  },

  newName: (kind: BackupKind, now = new Date()) => `kontrol-${kyivStamp(now)}-${kind}.sql.gz`,

  /** Вільне ім'я: дві копії однієї секунди не мають затерти одна одну, тож наступна бере наступну секунду */
  async freeName(kind: BackupKind, now = new Date()) {
    for (let i = 0; ; i++) {
      const name = backupsStorage.newName(kind, new Date(now.getTime() + i * 1000));
      const taken = await fs.access(path.join(root(), name)).then(
        () => true,
        () => false,
      );
      if (!taken) return name;
    }
  },

  /** Файл, який ще пишеться: у списку його немає, доки його не перейменують */
  partOf: (name: string) => path.join(tmp(), `${name}.part`),

  async list(): Promise<BackupFile[]> {
    await backupsStorage.ensure();
    const out: BackupFile[] = [];
    for (const name of await fs.readdir(root())) {
      const m = NAME.exec(name);
      if (!m) continue;
      const file = path.join(root(), name);
      const st = await fs.stat(file);
      out.push({
        name,
        kind: (m[2] as BackupKind | undefined) ?? 'daily',
        createdAt: st.mtime,
        size: st.size,
        meta: await readMeta(file),
      });
    }
    return out.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  },

  /** Копії старші за keepDays видаляються, але найсвіжіша лишається завжди; недописане — за добу */
  async rotate(now = Date.now()) {
    const all = await backupsStorage.list();
    const limit = now - config.BACKUP_KEEP_DAYS * 24 * 3600_000;
    for (const b of all.slice(1)) if (b.createdAt.getTime() < limit) await fs.rm(path.join(root(), b.name), { force: true });
    for (const f of await fs.readdir(tmp())) {
      const p = path.join(tmp(), f);
      if (now - (await fs.stat(p)).mtimeMs > STALE_MS) await fs.rm(p, { force: true });
    }
  },

  /**
   * Файли шаблонів ніколи не змінюються (новий файл — новий ключ), тож у дзеркало дописуємо лише нові.
   * Файли видалених шаблонів у дзеркалі лишаються: на них може вказувати старіша копія бази.
   */
  async mirrorFiles(): Promise<number> {
    return copyNew(config.filesDir, mirror());
  },

  /** Після відновлення бази повертає файли, на які вона може вказувати */
  async restoreFiles(): Promise<number> {
    return copyNew(mirror(), config.filesDir);
  },
};

async function copyNew(from: string, to: string) {
  await fs.mkdir(to, { recursive: true });
  const have = new Set(await fs.readdir(to));
  const src = await fs.readdir(from).catch(() => [] as string[]);
  let n = 0;
  for (const key of src) {
    if (!FILE_KEY.test(key) || have.has(key)) continue;
    await fs.copyFile(path.join(from, key), path.join(to, `${key}.part`));
    await fs.rename(path.join(to, `${key}.part`), path.join(to, key));
    n++;
  }
  return n;
}

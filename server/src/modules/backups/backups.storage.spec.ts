import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { backupsStorage } from './backups.storage';

const DAY_MS = 864e5;
const now = Date.UTC(2026, 11, 2, 10, 0); // 2 грудня, 12:00 за Києвом

async function put(name: string, ageDays: number) {
  const file = path.join(config.backupsDir, name);
  await fs.writeFile(file, 'x');
  const t = new Date(now - ageDays * DAY_MS);
  await fs.utimes(file, t, t);
}

beforeEach(async () => {
  await fs.rm(config.backupsDir, { recursive: true, force: true });
  await backupsStorage.ensure();
});

describe('тека резервних копій (ADR-0028)', () => {
  it("ім'я нової копії — час за Києвом і вид", () => {
    expect(backupsStorage.newName('manual', new Date('2026-12-01T22:05:09Z'))).toBe('kontrol-2026-12-02_000509-manual.sql.gz');
  });

  it('друга копія тієї ж секунди не затирає першу, а бере наступну секунду', async () => {
    const at = new Date('2026-12-02T08:41:00Z');
    await put(backupsStorage.newName('manual', at), 0);
    expect(await backupsStorage.freeName('manual', at)).toBe('kontrol-2026-12-02_104101-manual.sql.gz');
  });

  it('копії старого backup.sh без виду — щоденні', async () => {
    await put('kontrol-2026-11-26_0317.sql.gz', 1);
    expect((await backupsStorage.list()).map((b) => b.kind)).toEqual(['daily']);
  });

  it('чужі файли й шляхи в список не потрапляють і не відкриваються', async () => {
    await put('notes.txt', 1);
    await put('kontrol-2026-11-26_0317-evil.sql.gz', 1);
    expect(await backupsStorage.list()).toEqual([]);
    expect(backupsStorage.isName('../kontrol-2026-11-26_0317.sql.gz')).toBe(false);
    expect(() => backupsStorage.pathOf('../../etc/passwd')).toThrow();
  });

  it('новіші — вгорі', async () => {
    await put('kontrol-2026-11-30_031700-daily.sql.gz', 2);
    await put('kontrol-2026-12-02_031700-daily.sql.gz', 0);
    await put('kontrol-2026-12-01_031700-daily.sql.gz', 1);
    expect((await backupsStorage.list()).map((b) => b.name.slice(8, 18))).toEqual(['2026-12-02', '2026-12-01', '2026-11-30']);
  });

  it('видаляє копії старші за 14 днів, а 14-денну ще лишає', async () => {
    await put('kontrol-2026-11-01_031700-daily.sql.gz', 31);
    await put('kontrol-2026-11-17_031700-daily.sql.gz', 14.5);
    await put('kontrol-2026-11-19_031700-manual.sql.gz', 13.9);
    await put('kontrol-2026-12-02_031700-daily.sql.gz', 0);
    await backupsStorage.rotate(now);
    expect((await backupsStorage.list()).map((b) => b.name)).toEqual(['kontrol-2026-12-02_031700-daily.sql.gz', 'kontrol-2026-11-19_031700-manual.sql.gz']);
  });

  it('найсвіжішу копію не видаляє, навіть якщо вона стара', async () => {
    await put('kontrol-2026-10-01_031700-daily.sql.gz', 60);
    await put('kontrol-2026-09-01_031700-daily.sql.gz', 90);
    await backupsStorage.rotate(now);
    expect((await backupsStorage.list()).map((b) => b.name)).toEqual(['kontrol-2026-10-01_031700-daily.sql.gz']);
  });

  it('дзеркало файлів шаблонів: копіює лише нові ключі, а при відновленні повертає відсутні', async () => {
    const key = (c: string) => c.repeat(32);
    const own = config.filesDir;
    config.filesDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kontrol-files-mirror-'));
    try {
      await fs.writeFile(path.join(config.filesDir, key('a')), 'A');
      await fs.writeFile(path.join(config.filesDir, 'tmp-not-a-key'), 'T');
      expect(await backupsStorage.mirrorFiles()).toBe(1);
      expect(await backupsStorage.mirrorFiles()).toBe(0);
      await fs.rm(path.join(config.filesDir, key('a')));
      expect(await backupsStorage.restoreFiles()).toBe(1);
      expect(await fs.readFile(path.join(config.filesDir, key('a')), 'utf8')).toBe('A');
    } finally {
      config.filesDir = own;
    }
  });
});

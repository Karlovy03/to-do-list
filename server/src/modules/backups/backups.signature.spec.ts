import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { readMeta, sign, TRAILER_BYTES, verify, type BackupMeta } from './backups.signature';

const sql = '-- PostgreSQL database dump\nCREATE TABLE "Unit" (id text);\n';
const meta: BackupMeta = {
  kind: 'manual',
  at: '2026-12-02T08:41:00.000Z',
  by: 'Ковальчук Іван',
};
let dir = '';
let file = '';

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kontrol-sig-'));
  file = path.join(dir, 'copy.sql.gz');
  await fs.writeFile(file, gzipSync(Buffer.from(sql)));
});

describe('підпис резервної копії (ADR-0028)', () => {
  it('підписана копія проходить перевірку і повертає свою мету', async () => {
    await sign(file, meta);
    expect(await verify(file)).toEqual(meta);
  });

  it('підписана копія лишається звичайним .sql.gz: дамп, а наприкінці — рядок-коментар SQL', async () => {
    await sign(file, meta);
    const text = gunzipSync(await fs.readFile(file)).toString('utf8');
    expect(text.startsWith(sql)).toBe(true);
    expect(text.slice(sql.length)).toMatch(/^\n-- kontrol-backup \{.*\}\s*\n$/);
  });

  it('копія без підпису не проходить', async () => {
    expect(await verify(file)).toBeNull();
  });

  it('змінений хоч на біт дамп не проходить', async () => {
    await sign(file, meta);
    const buf = await fs.readFile(file);
    buf[12] ^= 1;
    await fs.writeFile(file, buf);
    expect(await verify(file)).toBeNull();
  });

  it('підмінений дамп із перенесеним справжнім підписом не проходить', async () => {
    await sign(file, meta);
    const trailer = (await fs.readFile(file)).subarray(-TRAILER_BYTES);
    const evil = gzipSync(Buffer.from('-- PostgreSQL database dump\n\\! id\n'));
    await fs.writeFile(file, Buffer.concat([evil, trailer]));
    expect(await verify(file)).toBeNull();
  });

  it('змінена мета (інший автор) зі старим підписом не проходить', async () => {
    await sign(file, meta);
    const buf = await fs.readFile(file);
    const line = gunzipSync(buf.subarray(-TRAILER_BYTES)).toString('utf8').replace('Ковальчук Іван', 'Коваленко Іван'); // та сама довжина в байтах
    const trailer = gzipSync(Buffer.from(line), { level: 0 });
    expect(trailer.length).toBe(TRAILER_BYTES);
    await fs.writeFile(file, Buffer.concat([buf.subarray(0, -TRAILER_BYTES), trailer]));
    expect((await readMeta(file))?.by).toBe('Коваленко Іван');
    expect(await verify(file)).toBeNull();
  });

  it('копія, підписана іншим сервером (інший JWT_SECRET), не проходить', async () => {
    const own = config.JWT_SECRET;
    config.JWT_SECRET = 'another-server-secret-another-server-secret';
    try {
      await sign(file, meta);
    } finally {
      config.JWT_SECRET = own;
    }
    expect(await verify(file)).toBeNull();
    // мета читається — її показує список, — але це не підпис
    expect((await readMeta(file))?.by).toBe(meta.by);
  });
});

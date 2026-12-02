import { createHmac, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { config } from '../../core/config';

/*
 * Підпис копії (ADR-0028). Відновлення виконує SQL файлу правами власника бази, тож чужий файл
 * — це будь-який код на сервері. Тому з файлу відновлюємо лише копії, підписані цим сервером.
 *
 * Підпис — останній gzip-блок файлу: рядок-коментар SQL фіксованої довжини
 * «-- kontrol-backup {json}». gzip розпаковує блоки підряд, тож файл лишається звичайним .sql.gz:
 * його відкриє gzip, psql і scripts/restore.sh. Блок без стиснення має сталий розмір — його легко відрізати.
 */

export type BackupKind = 'daily' | 'manual' | 'pre-deploy' | 'pre-restore' | 'uploaded';
export type BackupMeta = { kind: BackupKind; at: string; by: string | null };

const LINE_BYTES = 512;
const PREFIX = '\n-- kontrol-backup ';
const pad = (s: string) => {
  const body = Buffer.from(PREFIX + s, 'utf8');
  if (body.length > LINE_BYTES - 1) throw new Error('backup: meta too long');
  return Buffer.concat([body, Buffer.alloc(LINE_BYTES - 1 - body.length, 0x20), Buffer.from('\n')]);
};
const member = (line: Buffer) => gzipSync(line, { level: 0 });
export const TRAILER_BYTES = member(Buffer.alloc(LINE_BYTES, 0x20)).length;

/** Ключ підпису — похідний від JWT_SECRET: окремого секрету в .env не треба, а без JWT_SECRET систему однаково не підняти */
const key = () => createHmac('sha256', config.JWT_SECRET).update('kontrol-backup-signature-v1').digest();

async function mac(file: string, dumpBytes: number, meta: BackupMeta) {
  const h = createHmac('sha256', key());
  if (dumpBytes > 0)
    for await (const chunk of createReadStream(file, {
      start: 0,
      end: dumpBytes - 1,
    }))
      h.update(chunk as Buffer);
  h.update(JSON.stringify(meta));
  return h.digest('hex');
}

/** Дописує підпис у кінець готового файлу копії */
export async function sign(file: string, meta: BackupMeta) {
  const { size } = await fs.stat(file);
  const sig = await mac(file, size, meta);
  const trailer = member(pad(JSON.stringify({ ...meta, sig })));
  if (trailer.length !== TRAILER_BYTES) throw new Error('backup: trailer size');
  await fs.appendFile(file, trailer);
}

/** Мета з підпису без перевірки — для списку (усе в теці копій поклав сам сервер) */
export async function readMeta(file: string): Promise<(BackupMeta & { sig: string }) | null> {
  const { size } = await fs.stat(file);
  if (size <= TRAILER_BYTES) return null;
  const fh = await fs.open(file, 'r');
  try {
    const buf = Buffer.alloc(TRAILER_BYTES);
    await fh.read(buf, 0, TRAILER_BYTES, size - TRAILER_BYTES);
    const line = gunzipSync(buf).toString('utf8');
    if (!line.startsWith(PREFIX)) return null;
    const parsed: unknown = JSON.parse(line.slice(PREFIX.length).trim());
    return isMeta(parsed) ? parsed : null;
  } catch {
    return null;
  } finally {
    await fh.close();
  }
}

/** Справжня копія цього сервера: підпис є і збігається з умістом */
export async function verify(file: string): Promise<BackupMeta | null> {
  const found = await readMeta(file);
  if (!found) return null;
  const { sig, ...meta } = found;
  const { size } = await fs.stat(file);
  const expected = Buffer.from(await mac(file, size - TRAILER_BYTES, meta), 'hex');
  const given = Buffer.from(sig, 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected) ? meta : null;
}

const KINDS: readonly string[] = ['daily', 'manual', 'pre-deploy', 'pre-restore', 'uploaded'];
function isMeta(v: unknown): v is BackupMeta & { sig: string } {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.kind === 'string' &&
    KINDS.includes(o.kind) &&
    typeof o.at === 'string' &&
    (o.by === null || typeof o.by === 'string') &&
    typeof o.sig === 'string' &&
    /^[a-f0-9]{64}$/.test(o.sig)
  );
}

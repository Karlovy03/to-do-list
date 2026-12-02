import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGunzip, createGzip } from 'node:zlib';
import { config } from '../../core/config';
import { KEEP_JOURNAL } from './backups.repository';

/*
 * Робота з pg_dump і psql (ADR-0028). Клієнт PostgreSQL 16 стоїть в образі застосунку;
 * пароль іде через змінну оточення, а не аргумент — аргументи процесу видно в ps.
 */

const MARK = 'PostgreSQL database dump';

/** Параметри з'єднання з DATABASE_URL; параметри Prisma на кшталт ?schema= pg_dump не розуміє */
export function pgEnv(url = config.DATABASE_URL): NodeJS.ProcessEnv {
  const u = new URL(url);
  return {
    ...process.env,
    PGHOST: u.hostname,
    PGPORT: u.port || '5432',
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.slice(1)),
  };
}

function run(cmd: string, args: string[], wire: (p: ReturnType<typeof spawn>) => Promise<void>) {
  const p = spawn(cmd, args, { env: pgEnv(), stdio: ['pipe', 'pipe', 'pipe'] });
  let err = '';
  p.stderr!.on('data', (d: Buffer) => {
    if (err.length < 4000) err += d.toString();
  });
  const exited = new Promise<void>((resolve, reject) => {
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}: ${err.trim()}`))));
  });
  return Promise.all([wire(p), exited]).then(() => undefined);
}

/** pg_dump у стиснений файл (той самий формат, що й у scripts/backup.sh) */
export const dumpTo = (file: string) =>
  run('pg_dump', ['--clean', '--if-exists', '--no-password'], (p) => pipeline(p.stdout!, createGzip(), createWriteStream(file)));

/** Цілий gzip і справді дамп PostgreSQL: порожня чи обрізана копія не має витіснити добрі */
export async function looksLikeDump(file: string): Promise<boolean> {
  let head = '';
  try {
    // читаємо до кінця: так gzip перевіряє контрольні суми всього файлу
    await pipeline(createReadStream(file), createGunzip(), async (src: AsyncIterable<Buffer>) => {
      for await (const chunk of src) if (head.length < 100_000) head += chunk.toString('utf8');
    });
  } catch {
    return false;
  }
  return head.includes(MARK);
}

/**
 * Схема очищається повністю: --clean у дампі видаляє лише ті об'єкти, що є в самій копії.
 * Без цього таблиці новіших міграцій лишились би, а запису про ці міграції вже не було б —
 * і наступний migrate deploy упав би на «already exists».
 */
const CLEAN_SCHEMA = 'DROP SCHEMA IF EXISTS public CASCADE;\nCREATE SCHEMA public;\n';

/** Що psql виконує перед самим дампом: відкласти журнал дій, очистити схему */
export const RESTORE_PRELUDE = KEEP_JOURNAL + CLEAN_SCHEMA;

/**
 * Відновлює базу однією транзакцією разом з очищенням схеми: якщо щось піде не так, база лишається такою, як була.
 * ON_ERROR_STOP — зупинитися на першій помилці; -X — без чужих налаштувань psql.
 */
export const restoreFrom = (file: string) =>
  run('psql', ['-X', '-q', '--no-password', '-v', 'ON_ERROR_STOP=1', '--single-transaction'], async (p) => {
    p.stdin!.write(RESTORE_PRELUDE);
    await pipeline(createReadStream(file), createGunzip(), p.stdin!);
  });

/** Відновлена копія може бути старшою за код: доганяємо схему тими самими міграціями, що й деплой (ADR-0009) */
export function migrate() {
  const cli = require.resolve('prisma/build/index.js');
  const cwd = path.resolve(__dirname, '../../..');
  return new Promise<void>((resolve, reject) => {
    const p = spawn(process.execPath, [cli, 'migrate', 'deploy'], {
      cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    p.stdout.on('data', (d: Buffer) => (out += d.toString()));
    p.stderr.on('data', (d: Buffer) => (out += d.toString()));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`migrate deploy exited ${code}: ${out.slice(-2000)}`))));
  });
}

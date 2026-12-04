import { fromB64, random, subtle, toB64, utf8 } from './bytes';

/** 32 знаки без схожих (0/O, 1/I): 24 знаки × 5 біт = 120 біт — перебрати не вийде навіть серверу */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 24;
export const PBKDF2_ITER = 600_000;

export interface Backup {
  v: 1;
  salt: string;
  iv: string;
  ct: string;
  iter: number;
}

export function newRecoveryCode(): string {
  return [...random(CODE_LENGTH)].map((b) => ALPHABET[b & 31]).join('');
}

/** Як показати: шість груп по чотири (Figma 107) */
export const formatCode = (code: string) => code.match(/.{1,4}/g)?.join(' · ') ?? code;

/** Що людина ввела → код: без пробілів, крапок і дефісів, великими літерами */
export const normalizeCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const isCodeComplete = (code: string) => code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c));

async function codeKey(code: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const base = await subtle().importKey('raw', utf8(code), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Закритий ключ, зашифрований кодом: сервер зберігає, але відкрити не може */
export async function sealBackup(code: string, pkcs8: Uint8Array<ArrayBuffer>, iter = PBKDF2_ITER): Promise<Backup> {
  const salt = random(16);
  const iv = random(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, await codeKey(code, salt, iter), pkcs8);
  return { v: 1, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct), iter };
}

/** Невірний код — виняток (AES-GCM не пропустить) */
export async function openBackup(code: string, b: Backup): Promise<Uint8Array<ArrayBuffer>> {
  const key = await codeKey(code, fromB64(b.salt), b.iter);
  return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(b.iv) }, key, fromB64(b.ct)));
}

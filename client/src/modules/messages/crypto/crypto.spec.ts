import { describe, expect, it } from 'vitest';
import {
  commitOf, exportPrivate, exportPublic, formatCode, importPrivate, isCodeComplete, LINK_INFO, newEpochKey, newKeyPair, newRecoveryCode,
  normalizeCode, openBackup, openText, publicOf, safetyNumbers, sealBackup, sealText, unwrapBytes, wrapBytes,
} from '.';

describe('шифрування повідомлень (ADR-0036)', () => {
  it('ключ епохи, загорнутий для людини, розгортає лише вона', async () => {
    const [bondar, stranger] = [await newKeyPair(), await newKeyPair()];
    const key = newEpochKey();
    const w = await wrapBytes(await exportPublic(bondar.publicKey), key);
    expect(await unwrapBytes(bondar.privateKey, w)).toEqual(key);
    await expect(unwrapBytes(stranger.privateKey, w)).rejects.toThrow();
  });
  it('мітка призначення розділяє ключі: запечатане для підключення не розгорнеться як ключ розмови', async () => {
    const p = await newKeyPair();
    const w = await wrapBytes(await exportPublic(p.publicKey), newEpochKey(), LINK_INFO);
    await expect(unwrapBytes(p.privateKey, w)).rejects.toThrow();
  });
  it('текст відкривається лише в тій самій розмові, епосі й від того самого автора', async () => {
    const key = newEpochKey();
    const m = await sealText(key, 'c1', 2, 'bondar', 'Довідка до 15:00 ✓');
    expect(await openText(key, 'c1', 2, 'bondar', m)).toBe('Довідка до 15:00 ✓');
    await expect(openText(key, 'c2', 2, 'bondar', m)).rejects.toThrow();
    await expect(openText(key, 'c1', 2, 'savchuk', m)).rejects.toThrow();
    await expect(openText(key, 'c1', 3, 'bondar', m)).rejects.toThrow();
  });
  it('код відновлення: 24 знаки, вводиться з пробілами й малими; невірний — не відкриває', async () => {
    const code = newRecoveryCode();
    expect(isCodeComplete(code)).toBe(true);
    expect(formatCode(code).split(' · ')).toHaveLength(6);
    expect(normalizeCode(formatCode(code).toLowerCase())).toBe(code);
    const p = await newKeyPair();
    const pkcs8 = await exportPrivate(p.privateKey);
    const b = await sealBackup(code, pkcs8, 1000);
    const restored = await importPrivate(await openBackup(code, b));
    expect(await publicOf(restored)).toBe(await exportPublic(p.publicKey));
    await expect(openBackup(newRecoveryCode(), b)).rejects.toThrow();
  });
  it('три числа однакові на обох пристроях і змінюються з будь-яким ключем', async () => {
    const [a, b, c] = await Promise.all([newKeyPair(), newKeyPair(), newKeyPair()].map(async (k) => exportPublic((await k).publicKey)));
    const n = await safetyNumbers(a, b);
    expect(n).toEqual(await safetyNumbers(a, b));
    expect(n.every((x) => x >= 10 && x <= 99)).toBe(true);
    expect(await safetyNumbers(a, c)).not.toEqual(n);
  });
  it('зобов’язання — SHA-256 відкритого ключа (так само рахує сервер)', async () => {
    expect(await commitOf('NEW')).toBe('olP/CcWoZ44f0ZYrLDKSReE55F+cxs7U5detQsQQj8A=');
  });
});

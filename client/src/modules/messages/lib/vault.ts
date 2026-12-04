import { unwrapBytes } from '../crypto';
import type { EpochKey } from '../api/messages.api';
import type { Account, Archive } from '../store/keystore';

/** Ключі, якими цей пристрій відкриває ключі епох: поточний і, якщо є, попередні версії */
export interface Vault {
  account: Account;
  archive: Archive;
}

const cache = new Map<string, Uint8Array<ArrayBuffer>>();
const cacheKey = (conversationId: string, k: EpochKey) => `${conversationId}|${k.epoch}|${k.keyVersion}|${k.ct}`;

/** Закритий ключ для версії, якою загорнуто; немає — історія до «чистого аркуша» на цьому пристрої закрита */
export function keyFor(vault: Vault, keyVersion: number): CryptoKey | null {
  if (keyVersion === vault.account.keyVersion) return vault.account.privateKey;
  return vault.archive[keyVersion] ?? null;
}

/** Ключі епох розмови: що відкрилось — у map, що ні — у locked (Figma 111) */
export async function openEpochs(vault: Vault, conversationId: string, keys: EpochKey[]) {
  const open = new Map<number, Uint8Array<ArrayBuffer>>();
  const locked = new Set<number>();
  for (const k of keys) {
    const id = cacheKey(conversationId, k);
    const hit = cache.get(id);
    if (hit) {
      open.set(k.epoch, hit);
      continue;
    }
    const priv = keyFor(vault, k.keyVersion);
    try {
      if (!priv) throw new Error('no key');
      const raw = await unwrapBytes(priv, k);
      cache.set(id, raw);
      open.set(k.epoch, raw);
    } catch {
      locked.add(k.epoch);
    }
  }
  return { open, locked };
}

/** Після виходу з облікового запису чи відключення пристрою — нічого не лишати в пам'яті */
export const forgetEpochs = () => cache.clear();

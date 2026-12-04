import { ApiError } from '@/shared/api/client';
import {
  commitOf, exportPrivate, exportPublic, importPrivate, LINK_INFO, newKeyPair, newRecoveryCode, normalizeCode, openBackup, publicOf, safetyNumbers,
  sealBackup, unwrapBytes, wrapBytes,
} from '../crypto';
import { messagesApi, type DeviceLink } from '../api/messages.api';
import { keystore } from '../store/keystore';
import type { Vault } from './vault';
import { deviceLabel } from './deviceLabel';

const label = () => deviceLabel(navigator.userAgent);

/** Перше відкриття чи «почати з чистого аркуша»: новий ключ, код показуємо один раз (Figma 107) */
export async function createAccount(reset = false): Promise<string> {
  const pair = await newKeyPair();
  const code = newRecoveryCode();
  const publicKey = await exportPublic(pair.publicKey);
  const backup = await sealBackup(code, await exportPrivate(pair.privateKey));
  const { device } = await messagesApi.setup({ publicKey, backup, label: label(), reset });
  const me = await messagesApi.me(device.id);
  await keystore.wipe();
  await keystore.saveAccount({ keyVersion: me.key?.keyVersion ?? 1, publicKey, privateKey: pair.privateKey, deviceId: device.id });
  return code;
}

/** Новий код замість старого: та сама копія ключа, зашифрована по-новому (Figma 110) */
export async function replaceCode(vault: Vault): Promise<string> {
  const code = newRecoveryCode();
  await messagesApi.setBackup(await sealBackup(code, await exportPrivate(vault.account.privateKey)));
  return code;
}

/**
 * Код відновлення: на новому пристрої відкриває ключ облікового запису (Figma 108),
 * а на підключеному — попередні версії ключа, тобто історію до «чистого аркуша» (111). Повертає, скільки відкрито.
 */
export async function applyRecoveryCode(input: string, vault: Vault | null): Promise<number> {
  const code = normalizeCode(input);
  const { backup, keyVersion, previous } = await messagesApi.backup();
  let opened = 0;
  if (!vault) {
    const priv = await importPrivate(await openBackup(code, backup).catch(() => Promise.reject(new ApiError(400, 'bad_code'))));
    const publicKey = await publicOf(priv);
    const me = await messagesApi.me();
    if (me.key?.publicKey !== publicKey) throw new ApiError(400, 'bad_code');
    const { device } = await messagesApi.addDevice(label());
    await keystore.saveAccount({ keyVersion, publicKey, privateKey: priv, deviceId: device.id });
    opened++;
  }
  for (const p of previous) {
    const raw = await openBackup(code, p.backup).catch(() => null);
    if (!raw) continue;
    await keystore.addArchived(p.keyVersion, await importPrivate(raw));
    opened++;
  }
  if (!opened) throw new ApiError(400, 'bad_code');
  return opened;
}

/** Новий пристрій: тимчасовий ключ, зобов'язання на сервер; далі — чекати на підключений пристрій (Figma 108) */
export async function startLink() {
  const temp = await newKeyPair();
  const newPub = await exportPublic(temp.publicKey);
  const { link } = await messagesApi.createLink(label(), await commitOf(newPub));
  return { link, temp, newPub };
}

/** Крок нового пристрою за станом запиту; повертає три числа, коли вони вже є */
export async function stepNewDevice(link: DeviceLink, temp: CryptoKeyPair, newPub: string): Promise<{ numbers?: [number, number, number]; done?: boolean }> {
  if (link.status === 'OFFERED') await messagesApi.reveal(link.id, newPub).catch(() => undefined);
  if (link.status === 'REVEALED' && link.oldPub) return { numbers: await safetyNumbers(link.oldPub, newPub) };
  if (link.status === 'SEALED' && link.sealed && link.oldPub) {
    const priv = await importPrivate(await unwrapBytes(temp.privateKey, link.sealed, LINK_INFO));
    const publicKey = await publicOf(priv);
    // ключ має бути саме той, що показав підключений пристрій, і той, що знає сервер
    const me = await messagesApi.me();
    if (publicKey !== link.oldPub || me.key?.publicKey !== publicKey) throw new ApiError(409, 'link_commit');
    const { device } = await messagesApi.addDevice(link.label);
    await keystore.saveAccount({ keyVersion: me.key.keyVersion, publicKey, privateKey: priv, deviceId: device.id });
    return { done: true };
  }
  return {};
}

/** Підключений пристрій: показати свій ключ на запит, що чекає; три числа — коли новий розкрив свій (Figma 109) */
export async function stepOldDevice(link: DeviceLink, vault: Vault): Promise<[number, number, number] | null> {
  if (link.status === 'WAITING') {
    await messagesApi.offer(link.id, vault.account.publicKey).catch(() => undefined);
    return null;
  }
  if (link.status !== 'REVEALED' || !link.newPub || link.oldPub !== vault.account.publicKey) return null;
  // новий пристрій не міг змінити ключ після того, як побачив наш
  if ((await commitOf(link.newPub)) !== link.commit) return null;
  return safetyNumbers(link.oldPub, link.newPub);
}

/** «Так, це я»: запечатати ключ облікового запису для нового пристрою */
export async function approveLink(link: DeviceLink, vault: Vault) {
  if (!link.newPub) return;
  await messagesApi.seal(link.id, await wrapBytes(link.newPub, await exportPrivate(vault.account.privateKey), LINK_INFO));
}

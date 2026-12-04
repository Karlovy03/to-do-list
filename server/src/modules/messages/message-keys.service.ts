import type { MessageKey, Prisma, User } from '@prisma/client';
import { conflict, notFound } from '../../core/http-error';
import { transaction } from '../../core/prisma';
import { announce } from '../live';
import { messageKeysRepository as keys } from './message-keys.repository';
import { messagesRepository as convs } from './messages.repository';
import type { Backup, SetupInput } from './messages.schemas';
import { serializeDevice } from './messages.serializer';

const MAX_PREVIOUS = 10;

/** Попередні версії ключа з копіями — знайдений старий код відкриє історію до «чистого аркуша» */
function keepPrevious(k: MessageKey): Prisma.InputJsonValue {
  const list = Array.isArray(k.previous) ? (k.previous as Prisma.InputJsonValue[]) : [];
  const own = k.backup ? [{ keyVersion: k.keyVersion, publicKey: k.publicKey, backup: k.backup as Prisma.InputJsonValue }] : [];
  return [...list, ...own].slice(-MAX_PREVIOUS);
}

/** Свої пристрої оновлюють «Захищені повідомлення» одразу */
const announceSelf = (userId: string) => announce({ t: 'msglink' }, (v) => v.id === userId);

/** Ключ людини, її пристрої й резервна копія (ADR-0036). Закритого ключа сервер не має й не отримує */
export const messageKeysService = {
  async me(user: User, deviceId?: string) {
    const [key, devices] = await Promise.all([keys.find(user.id), keys.devices(user.id)]);
    const deviceKnown = deviceId ? await keys.touchDevice(user.id, deviceId) : false;
    return {
      key: key ? { publicKey: key.publicKey, keyVersion: key.keyVersion, hasBackup: !!key.backup, backupAt: key.backupAt?.toISOString() ?? null } : null,
      devices: devices.map(serializeDevice),
      deviceKnown,
      notifyMessages: user.notifyMessages,
    };
  },

  /**
   * Перше відкриття — новий ключ; reset — «почати з чистого аркуша»: нова версія ключа, старі пристрої відключено,
   * у всіх розмовах потрібна нова епоха (старі для нового ключа недоступні).
   */
  async setup(user: User, input: SetupInput) {
    const existing = await keys.find(user.id);
    if (existing && !input.reset) throw conflict('key_exists');
    const device = await transaction(async (db) => {
      if (existing) {
        await keys.replace(user.id, input.publicKey, input.backup, keepPrevious(existing), db);
        await keys.removeAllDevices(user.id, db);
        await convs.requireRotationFor(user.id, db);
      } else await keys.create(user.id, input.publicKey, input.backup, db);
      return keys.addDevice(user.id, input.label, db);
    });
    announceSelf(user.id);
    return { device: serializeDevice(device) };
  },

  /** Зашифрована копія ключа — для відновлення кодом на новому пристрої */
  async backup(user: User) {
    const key = await keys.find(user.id);
    if (!key?.backup) throw notFound();
    return { backup: key.backup, keyVersion: key.keyVersion, previous: key.previous };
  },

  async setBackup(user: User, backup: Backup) {
    if (!(await keys.find(user.id))) throw conflict('no_key');
    await keys.setBackup(user.id, backup);
    announceSelf(user.id);
  },

  /** Новий пристрій після підключення чи коду відновлення */
  async addDevice(user: User, label: string) {
    if (!(await keys.find(user.id))) throw conflict('no_key');
    const device = await keys.addDevice(user.id, label);
    announceSelf(user.id);
    return { device: serializeDevice(device) };
  },

  async removeDevice(user: User, id: string) {
    await keys.removeDevice(user.id, id);
    announceSelf(user.id);
  },

  async setNotify(user: User, notifyMessages: boolean) {
    await keys.setNotify(user.id, notifyMessages);
    return { notifyMessages };
  },

  /** Відкриті ключі колег — щоб загорнути їм ключ розмови */
  async publicKeys(ids: string[]) {
    return { keys: await keys.findMany([...new Set(ids)]) };
  },
};

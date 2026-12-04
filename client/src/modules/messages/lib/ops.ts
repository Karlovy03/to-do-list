import { ApiError } from '@/shared/api/client';
import { newEpochKey, wrapBytes } from '../crypto';
import { messagesApi, type Conversation, type PublicKey, type Wrap } from '../api/messages.api';

/** Ключ епохи — кожному, хто має ключ облікового запису; хто ще не має, отримає пізніше (fill) */
export async function wrapForAll(keys: PublicKey[], epochKey: Uint8Array<ArrayBuffer>): Promise<Wrap[]> {
  return Promise.all(keys.map(async (k) => ({ userId: k.userId, keyVersion: k.keyVersion, ...(await wrapBytes(k.publicKey, epochKey)) })));
}

const freshKeys = async (ids: string[]) => (await messagesApi.publicKeys([...new Set(ids)])).keys;

/** Хтось змінив ключ між нашими запитами — сервер відповідає 409, пробуємо ще раз зі свіжими */
async function retryStale<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409 && e.code === 'wraps_stale') || i >= tries) throw e;
    }
  }
}

export function createConversation(meId: string, memberIds: string[], title: string) {
  return retryStale(async () => {
    const key = newEpochKey();
    const wraps = await wrapForAll(await freshKeys([meId, ...memberIds]), key);
    return messagesApi.create({ memberIds, title, wraps });
  });
}

/** Нова епоха для поточного складу — після виходу чи нового ключа когось із учасників */
export async function rotate(c: Conversation) {
  try {
    await retryStale(async () => {
      const wraps = await wrapForAll(await freshKeys(c.members.map((m) => m.id)), newEpochKey());
      await messagesApi.rotate(c.id, { epoch: c.epoch + 1, wraps });
    });
  } catch (e) {
    // хтось інший щойно зробив те саме — нас влаштовує
    if (!(e instanceof ApiError && e.code === 'epoch_stale')) throw e;
  }
}

export function addMember(c: Conversation, userId: string) {
  return retryStale(async () => {
    const wraps = await wrapForAll(await freshKeys([...c.members.map((m) => m.id), userId]), newEpochKey());
    await messagesApi.addMember(c.id, { userId, epoch: c.epoch + 1, wraps });
  });
}

/** Догорнути ключ поточної епохи тим, хто отримав ключ облікового запису пізніше */
export async function fillMissing(c: Conversation, missing: PublicKey[], current: Uint8Array<ArrayBuffer> | undefined) {
  if (!missing.length || !current || c.needsRotation) return;
  await messagesApi.fill(c.id, { epoch: c.epoch, wraps: await wrapForAll(missing, current) }).catch(() => undefined);
}

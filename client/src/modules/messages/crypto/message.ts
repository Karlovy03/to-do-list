import { fromB64, random, subtle, toB64, utf8 } from './bytes';

/** Повідомлення прив'язане до розмови, епохи й автора: сервер не перенесе його в іншу розмову чи не припише іншому */
const aad = (conversationId: string, epoch: number, senderId: string) => utf8(`${conversationId}|${epoch}|${senderId}`);
const aes = (raw: Uint8Array<ArrayBuffer>) => subtle().importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

export interface Sealed {
  iv: string;
  body: string;
}

export async function sealText(epochKey: Uint8Array<ArrayBuffer>, conversationId: string, epoch: number, senderId: string, text: string): Promise<Sealed> {
  const iv = random(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: aad(conversationId, epoch, senderId) }, await aes(epochKey), utf8(text));
  return { iv: toB64(iv), body: toB64(ct) };
}

export async function openText(epochKey: Uint8Array<ArrayBuffer>, conversationId: string, epoch: number, senderId: string, m: Sealed): Promise<string> {
  const pt = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(m.iv), additionalData: aad(conversationId, epoch, senderId) }, await aes(epochKey), fromB64(m.body));
  return new TextDecoder().decode(pt);
}

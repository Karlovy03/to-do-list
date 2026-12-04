import { fromB64, random, subtle, toB64 } from './bytes';
import { exportPublic, newKeyPair, sharedKey, WRAP_INFO } from './keys';

export interface Wrapped {
  ephPub: string;
  iv: string;
  ct: string;
}

/** Загорнути байти для власника відкритого ключа (ECIES): разовий ключ + ECDH + AES-GCM */
export async function wrapBytes(recipientPub: string, data: Uint8Array<ArrayBuffer>, info = WRAP_INFO): Promise<Wrapped> {
  const eph = await newKeyPair();
  const key = await sharedKey(eph.privateKey, recipientPub, info);
  const iv = random(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, data);
  return { ephPub: await exportPublic(eph.publicKey), iv: toB64(iv), ct: toB64(ct) };
}

/** Розгорнути своїм закритим ключем; чужий ключ чи підмінений шифр — виняток */
export async function unwrapBytes(priv: CryptoKey, w: Wrapped, info = WRAP_INFO): Promise<Uint8Array<ArrayBuffer>> {
  const key = await sharedKey(priv, w.ephPub, info);
  return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(w.iv) }, key, fromB64(w.ct)));
}

/** Новий ключ епохи розмови — 32 випадкові байти */
export const newEpochKey = () => random(32);

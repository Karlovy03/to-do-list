import { fromB64, subtle, toB64, utf8 } from './bytes';

/** Ключ облікового запису — ECDH P-256; закритий не залишає пристроїв людини (ADR-0036) */
export const EC = { name: 'ECDH', namedCurve: 'P-256' } as const;
/** Однакові з сервером (server/src/integration/messages.db.spec.ts) — інакше ключі не розгорнуться */
export const WRAP_INFO = 'kontrol-wrap-v1';
export const LINK_INFO = 'kontrol-link-v1';

export const newKeyPair = () => subtle().generateKey(EC, true, ['deriveBits']) as Promise<CryptoKeyPair>;
export const exportPublic = async (key: CryptoKey) => toB64(await subtle().exportKey('raw', key));
export const importPublic = (b64: string) => subtle().importKey('raw', fromB64(b64), EC, false, []);
export const exportPrivate = async (key: CryptoKey) => new Uint8Array(await subtle().exportKey('pkcs8', key));
export const importPrivate = (pkcs8: Uint8Array<ArrayBuffer>) => subtle().importKey('pkcs8', pkcs8, EC, true, ['deriveBits']);

/** Відкритий ключ із закритого — щоб звірити, що відновлено саме той ключ */
export async function publicOf(priv: CryptoKey): Promise<string> {
  const jwk = await subtle().exportKey('jwk', priv);
  const pub = await subtle().importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true }, EC, true, []);
  return exportPublic(pub);
}

/** Спільний AES-ключ: ECDH → HKDF-SHA-256 з міткою призначення */
export async function sharedKey(priv: CryptoKey, pubB64: string, info: string) {
  const bits = await subtle().deriveBits({ name: 'ECDH', public: await importPublic(pubB64) }, priv, 256);
  const ikm = await subtle().importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: utf8(info) }, ikm, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

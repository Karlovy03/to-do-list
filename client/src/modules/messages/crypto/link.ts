import { subtle, toB64, utf8 } from './bytes';

/** Зобов'язання нового пристрою: base64(SHA-256(newPub)) — так само рахує сервер */
export const commitOf = async (newPub: string) => toB64(await subtle().digest('SHA-256', utf8(newPub)));

/**
 * Три числа для звірки (Figma 108/109): з обох відкритих ключів. Сервер, що підмінив би ключ,
 * мусив би вгадати числа заздалегідь — новий пристрій зафіксував свій ключ раніше, ніж побачив старий.
 */
export async function safetyNumbers(oldPub: string, newPub: string): Promise<[number, number, number]> {
  const h = new Uint8Array(await subtle().digest('SHA-256', utf8(`${oldPub}|${newPub}`)));
  const n = (i: number) => (((h[i] << 8) | h[i + 1]) % 90) + 10;
  return [n(0), n(2), n(4)];
}

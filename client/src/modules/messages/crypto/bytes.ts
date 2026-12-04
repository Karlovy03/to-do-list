/** base64 і байти — те, що ходить між пристроєм і сервером (ADR-0036) */
export function toB64(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function fromB64(text: string): Uint8Array<ArrayBuffer> {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export const utf8 = (text: string) => new TextEncoder().encode(text);
export const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export const subtle = () => crypto.subtle;

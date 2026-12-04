import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { webcrypto as wc } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../core/prisma';
import { signToken } from '../core/auth';
import { createApp } from '../app';

/*
 * Особисті повідомлення наскрізно (ADR-0036) зі справжнім шифруванням, як на пристрої:
 * сервер і база бачать лише шифр; адміністраторові розмови «не існує»; після виходу з групи —
 * спершу нова епоха; новий учасник не читає того, що було до нього.
 */
const run = process.env.INTEGRATION === '1';
const tag = `msg${Date.now()}`;
const s = wc.subtle;
const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString('base64');
const unb64 = (t: string) => new Uint8Array(Buffer.from(t, 'base64'));
const enc = new TextEncoder();
const EC = { name: 'ECDH', namedCurve: 'P-256' } as const;
/** Те саме, що в клієнті (modules/messages/crypto) */
const WRAP_INFO = 'kontrol-wrap-v1';

let server: Server;
let base = '';
const ids: Record<string, string> = {};
const pairs: Record<string, CryptoKeyPair> = {};
const req = async (who: string, method: string, path: string, body?: unknown) => {
  const res = await fetch(`${base}/api/messages${path}`, {
    method,
    headers: { Authorization: `Bearer ${signToken(ids[who], 0)}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : ((await res.json()) as Record<string, any>) };
};

async function hkdfKey(shared: ArrayBuffer, info: string) {
  const ikm = await s.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  return s.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) }, ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function wrapFor(who: string, raw: Uint8Array) {
  const eph = await s.generateKey(EC, true, ['deriveBits']);
  const pub = await s.importKey('raw', await s.exportKey('raw', pairs[who].publicKey), EC, false, []);
  const key = await hkdfKey(await s.deriveBits({ name: 'ECDH', public: pub }, eph.privateKey, 256), WRAP_INFO);
  const iv = wc.getRandomValues(new Uint8Array(12));
  return { userId: ids[who], keyVersion: 1, ephPub: b64(await s.exportKey('raw', eph.publicKey)), iv: b64(iv), ct: b64(await s.encrypt({ name: 'AES-GCM', iv }, key, raw)) };
}
async function unwrap(who: string, w: { ephPub: string; iv: string; ct: string }) {
  const eph = await s.importKey('raw', unb64(w.ephPub), EC, false, []);
  const key = await hkdfKey(await s.deriveBits({ name: 'ECDH', public: eph }, pairs[who].privateKey, 256), WRAP_INFO);
  return new Uint8Array(await s.decrypt({ name: 'AES-GCM', iv: unb64(w.iv) }, key, unb64(w.ct)));
}
const aes = (raw: Uint8Array) => s.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function seal(raw: Uint8Array, conv: string, epoch: number, sender: string, text: string) {
  const iv = wc.getRandomValues(new Uint8Array(12));
  const ct = await s.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(`${conv}|${epoch}|${ids[sender]}`) }, await aes(raw), enc.encode(text));
  return { epoch, iv: b64(iv), body: b64(ct) };
}
async function open(raw: Uint8Array, conv: string, m: { epoch: number; senderId: string; iv: string; body: string }) {
  const pt = await s.decrypt({ name: 'AES-GCM', iv: unb64(m.iv), additionalData: enc.encode(`${conv}|${m.epoch}|${m.senderId}`) }, await aes(raw), unb64(m.body));
  return new TextDecoder().decode(pt);
}
const backup = { v: 1, salt: b64(new Uint8Array(16)), iv: b64(new Uint8Array(12)), ct: b64(new Uint8Array(64)), iter: 600_000 };

describe.skipIf(!run)('особисті повідомлення на реальній базі (ADR-0036)', () => {
  beforeAll(async () => {
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    for (const [key, role] of [['admin', 'ADMIN'], ['a', 'MEMBER'], ['b', 'MEMBER'], ['c', 'MEMBER'], ['d', 'MEMBER']] as const) {
      ids[key] = (await prisma.user.create({ data: { login: `${tag}-${key}`, fullName: `${tag} ${key}`, role, passwordHash: 'x' } })).id;
      pairs[key] = await s.generateKey(EC, true, ['deriveBits']);
      if (key === 'admin') continue;
      const publicKey = b64(await s.exportKey('raw', pairs[key].publicKey));
      expect((await req(key, 'POST', '/key', { publicKey, backup, label: 'ПК' })).status).toBe(201);
    }
  });

  afterAll(async () => {
    server?.close();
    if (!run) return;
    await prisma.conversation.deleteMany({ where: { createdBy: { login: { startsWith: tag } } } });
    await prisma.user.deleteMany({ where: { login: { startsWith: tag } } });
  });

  it('розмова двох: другий розшифровує, у базі — лише шифр, адміністратор отримує 404', async () => {
    const created = await req('a', 'POST', '/conversations', { memberIds: [ids.b], title: '', wraps: [] });
    expect(created.status).toBe(409); // ключ не загорнуто — сервер не створює розмову, яку хтось не прочитає
    const probe = `${tag} таємниця`;
    const raw = wc.getRandomValues(new Uint8Array(32));
    const wraps = [await wrapFor('a', raw), await wrapFor('b', raw)];
    const ok = await req('a', 'POST', '/conversations', { memberIds: [ids.b], title: '', wraps });
    expect(ok.status).toBe(201);
    const id = ok.body!.conversation.id as string;
    expect((await req('a', 'POST', `/conversations/${id}/messages`, await seal(raw, id, 1, 'a', probe))).status).toBe(201);

    const got = await req('b', 'GET', `/conversations/${id}`);
    const mine = await unwrap('b', got.body!.keys[0]);
    const page = await req('b', 'GET', `/conversations/${id}/messages`);
    const text = page.body!.messages.find((m: { kind: string }) => m.kind === 'TEXT');
    expect(await open(mine, id, text)).toBe(probe);

    const stored = await prisma.message.findMany({ where: { conversationId: id } });
    expect(JSON.stringify(stored)).not.toContain('таємниця');
    expect((await req('admin', 'GET', `/conversations/${id}`)).status).toBe(404);
    expect((await req('admin', 'GET', `/conversations/${id}/messages`)).status).toBe(404);
    expect((await req('c', 'POST', `/conversations/${id}/messages`, await seal(raw, id, 1, 'c', 'x'))).status).toBe(404);
  });

  it('група: після виходу — спершу нова епоха; новий учасник не бачить старого', async () => {
    const raw1 = wc.getRandomValues(new Uint8Array(32));
    const created = await req('a', 'POST', '/conversations', {
      memberIds: [ids.b, ids.c], title: `${tag} Штаб`, wraps: await Promise.all(['a', 'b', 'c'].map((w) => wrapFor(w, raw1))),
    });
    const id = created.body!.conversation.id as string;
    expect((await req('a', 'POST', `/conversations/${id}/messages`, await seal(raw1, id, 1, 'a', 'до виходу'))).status).toBe(201);

    expect((await req('c', 'DELETE', `/conversations/${id}/members/${ids.c}`)).status).toBe(204);
    expect((await req('c', 'GET', `/conversations/${id}`)).status).toBe(404);
    const blocked = await req('a', 'POST', `/conversations/${id}/messages`, await seal(raw1, id, 1, 'a', 'x'));
    expect(blocked.body).toMatchObject({ error: 'rotate_required' });

    const raw2 = wc.getRandomValues(new Uint8Array(32));
    const withLeaver = await Promise.all(['a', 'b', 'c'].map((w) => wrapFor(w, raw2)));
    expect((await req('a', 'POST', `/conversations/${id}/rotate`, { epoch: 2, wraps: withLeaver })).body).toMatchObject({ error: 'wraps_stale' });
    expect((await req('a', 'POST', `/conversations/${id}/rotate`, { epoch: 2, wraps: withLeaver.slice(0, 2) })).status).toBe(204);

    const raw3 = wc.getRandomValues(new Uint8Array(32));
    const add = { userId: ids.d, epoch: 3, wraps: await Promise.all(['a', 'b', 'd'].map((w) => wrapFor(w, raw3))) };
    expect((await req('b', 'POST', `/conversations/${id}/members`, add)).status).toBe(403);
    expect((await req('a', 'POST', `/conversations/${id}/members`, add)).status).toBe(204);
    const seen = await req('d', 'GET', `/conversations/${id}/messages`);
    expect(seen.body!.messages.every((m: { epoch: number }) => m.epoch >= 3)).toBe(true);
    const keys = (await req('d', 'GET', `/conversations/${id}`)).body!.keys as { epoch: number }[];
    expect(keys.map((k) => k.epoch)).toEqual([3]);
  });

  it('«почати з чистого аркуша»: пристрої відключено, у розмовах потрібна нова епоха', async () => {
    const fresh = await s.generateKey(EC, true, ['deriveBits']);
    const r = await req('b', 'POST', '/key', { publicKey: b64(await s.exportKey('raw', fresh.publicKey)), backup, label: 'Телефон', reset: true });
    expect(r.status).toBe(201);
    const me = await req('b', 'GET', '/me');
    expect(me.body!.key.keyVersion).toBe(2);
    expect(me.body!.devices).toHaveLength(1);
    // стара копія лишилась: знайдений старий код відкриє історію до «чистого аркуша»
    expect((await req('b', 'GET', '/key/backup')).body!.previous).toMatchObject([{ keyVersion: 1 }]);
    const list = (await req('b', 'GET', '/conversations')).body!.conversations as { needsRotation: boolean }[];
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((c) => c.needsRotation)).toBe(true);
  });
});

import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../core/prisma';
import { signToken } from '../core/auth';
import { createApp } from '../app';

/* «Контакти» і профіль наскрізно (ADR-0025): хто бачить мобільний, хто змінює контакти й фото */
const run = process.env.INTEGRATION === '1';
const tag = `ic${Date.now()}`;

let server: Server;
let base = '';
const ids: Record<string, string> = {};
const auth = (who: string) => ({ Authorization: `Bearer ${signToken(ids[who], 0)}` });
const json = (who: string) => ({ ...auth(who), 'Content-Type': 'application/json' });

type Contact = { id: string; mobilePhone: string | null; workPhone: string; avatar: string | null };
const contactsOf = async (who: string) => (await (await fetch(`${base}/api/users/contacts`, { headers: auth(who) })).json()) as Contact[];

describe.skipIf(!run)('профіль і «Контакти» на реальній базі', () => {
  beforeAll(async () => {
    const a = await prisma.unit.create({ data: { name: `${tag} Відділ А` } });
    const b = await prisma.unit.create({ data: { name: `${tag} Відділ Б` } });
    const user = async (key: string, role: 'ADMIN' | 'DIRECTOR' | 'MEMBER', unitId: string | null) => {
      ids[key] = (await prisma.user.create({ data: { login: `${tag}-${key}`, fullName: `${tag} ${key}`, role, unitId, passwordHash: 'x' } })).id;
    };
    await user('owner', 'MEMBER', a.id);
    await user('mate', 'MEMBER', a.id);
    await user('other', 'MEMBER', b.id);
    await user('director', 'DIRECTOR', null);
    await user('admin', 'ADMIN', null);
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server?.close();
    if (!run) return;
    await prisma.user.deleteMany({ where: { login: { startsWith: tag } } });
    await prisma.unit.deleteMany({ where: { name: { startsWith: tag } } });
  });

  it('людина змінює свої контакти, мобільний зводиться до одного вигляду', async () => {
    const res = await fetch(`${base}/api/profile/contacts`, {
      method: 'PUT',
      headers: json('owner'),
      body: JSON.stringify({ email: 'Owner@NPU.gov.ua', workPhone: '25-14', mobilePhone: '067 412 35 08', mobileVisibility: 'UNIT' }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ email: 'owner@npu.gov.ua', workPhone: '25-14', mobilePhone: '+380 67 412 35 08', mobileVisibility: 'UNIT' });
  });

  it('«Мій підрозділ»: мобільний бачать свій відділ, адміністратор і сама людина; інший відділ і директор — ні', async () => {
    const seen = async (who: string) => (await contactsOf(who)).find((c) => c.id === ids.owner)?.mobilePhone;
    expect(await seen('owner')).toBe('+380 67 412 35 08');
    expect(await seen('mate')).toBe('+380 67 412 35 08');
    expect(await seen('admin')).toBe('+380 67 412 35 08');
    expect(await seen('other')).toBeNull();
    expect(await seen('director')).toBeNull();
    // службовий бачать усі
    expect((await contactsOf('other')).find((c) => c.id === ids.owner)?.workPhone).toBe('25-14');
  });

  it('чужі контакти й фото змінює лише адміністратор', async () => {
    const patch = (who: string) =>
      fetch(`${base}/api/users/${ids.owner}`, { method: 'PATCH', headers: json(who), body: JSON.stringify({ workPhone: '31-02' }) });
    expect((await patch('director')).status).toBe(403);
    expect((await patch('mate')).status).toBe(403);
    expect((await patch('admin')).status).toBe(200);
    const del = (who: string) => fetch(`${base}/api/users/${ids.owner}/avatar`, { method: 'DELETE', headers: auth(who) });
    expect((await del('mate')).status).toBe(403);
    expect((await del('director')).status).toBe(403);
  });

  it('фото: завантажує сама людина, бачать усі, прибирає адміністратор', async () => {
    const jpeg = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#0e2357' } }).jpeg().toBuffer();
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(jpeg)], { type: 'image/jpeg' }), 'me.jpg');
    const up = await fetch(`${base}/api/profile/avatar`, { method: 'PUT', headers: auth('owner'), body: form });
    expect(up.status).toBe(200);
    const version = ((await up.json()) as { avatar: string | null }).avatar;
    expect(version).toBeTruthy();
    expect((await contactsOf('other')).find((c) => c.id === ids.owner)?.avatar).toBe(version);
    const img = await fetch(`${base}/api/users/${ids.owner}/avatar?v=${version}`, { headers: auth('other') });
    expect(img.headers.get('content-type')).toBe('image/webp');
    expect((await sharp(Buffer.from(await img.arrayBuffer())).metadata()).width).toBe(256);
    expect((await fetch(`${base}/api/users/${ids.owner}/avatar`, { method: 'DELETE', headers: auth('admin') })).status).toBe(204);
    expect((await fetch(`${base}/api/users/${ids.owner}/avatar`, { headers: auth('other') })).status).toBe(404);
  });

  it('не картинку не приймає', async () => {
    const form = new FormData();
    form.append('file', new Blob(['%PDF-1.7'], { type: 'image/jpeg' }), 'me.jpg');
    const res = await fetch(`${base}/api/profile/avatar`, { method: 'PUT', headers: auth('owner'), body: form });
    expect([res.status, ((await res.json()) as { error: string }).error]).toEqual([400, 'avatar_bad_format']);
  });
});

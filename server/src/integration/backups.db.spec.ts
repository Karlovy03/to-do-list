import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../core/prisma';
import { signToken } from '../core/auth';
import { verify } from '../modules/backups/backups.signature';
import { createApp } from '../app';

/*
 * Резервні копії наскрізно (ADR-0028): лише адміністратор; справжній pg_dump; файл приймається лише з підписом цього сервера.
 * Саме відновлення тут не запускаємо: воно замінило б усю базу під іншими наскрізними тестами.
 */
const run = process.env.INTEGRATION === '1';
const tag = `bak${Date.now()}`;

let server: Server;
let base = '';
const ids: Record<string, string> = {};
const auth = (who: string) => ({ Authorization: `Bearer ${signToken(ids[who], 0)}` });
const call = (who: string, method: string, p: string, body?: FormData | object) =>
  fetch(`${base}/api${p}`, {
    method,
    headers: { ...auth(who), ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
const fileForm = (buf: Buffer) => {
  const fd = new FormData();
  fd.append('file', new Blob([new Uint8Array(buf)]), 'copy.sql.gz');
  return fd;
};

type Item = { name: string; kind: string; size: number; by: string | null; original: { kind: string } | null };

describe.skipIf(!run)('резервні копії на реальній базі (ADR-0028)', () => {
  beforeAll(async () => {
    const user = async (key: string, role: 'ADMIN' | 'DIRECTOR' | 'MANAGER' | 'MEMBER') => {
      ids[key] = (await prisma.user.create({ data: { login: `${tag}-${key}`, fullName: `${tag} ${key}`, role, passwordHash: 'x' } })).id;
    };
    await user('admin', 'ADMIN');
    await user('director', 'DIRECTOR');
    await user('head', 'MANAGER');
    await user('member', 'MEMBER');
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server?.close();
    if (!run) return;
    await prisma.user.deleteMany({ where: { login: { startsWith: tag } } });
  });

  it('лише адміністратор: директор, керівник і виконавець отримують 403 на кожну дію', async () => {
    const name = 'kontrol-2026-12-02_031700-daily.sql.gz';
    for (const who of ['director', 'head', 'member']) {
      expect((await call(who, 'GET', '/backups')).status).toBe(403);
      expect((await call(who, 'POST', '/backups')).status).toBe(403);
      expect((await call(who, 'POST', '/backups/upload', fileForm(Buffer.from('x')))).status).toBe(403);
      expect((await call(who, 'GET', `/backups/${name}/download`)).status).toBe(403);
      expect((await call(who, 'POST', `/backups/${name}/restore`, { confirm: 'ВІДНОВИТИ' })).status).toBe(403);
    }
  });

  it('адміністратор робить копію: вона в списку, завантажується і має справжній підпис', async () => {
    const res = await call('admin', 'POST', '/backups');
    expect(res.status).toBe(201);
    const made = (await res.json()) as Item;
    expect(made.kind).toBe('manual');
    expect(made.by).toBe(`${tag} admin`);
    const list = (await (await call('admin', 'GET', '/backups')).json()) as { items: Item[] };
    expect(list.items[0].name).toBe(made.name);
    const dl = await call('admin', 'GET', `/backups/${made.name}/download`);
    expect(dl.status).toBe(200);
    const tmp = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'kontrol-dl-')), made.name);
    await fs.writeFile(tmp, Buffer.from(await dl.arrayBuffer()));
    expect((await verify(tmp))?.kind).toBe('manual');
  });

  it('завантажена назад копія цього сервера приймається як «З файлу» з датою оригіналу', async () => {
    const made = (await (await call('admin', 'POST', '/backups')).json()) as Item;
    const buf = Buffer.from(await (await call('admin', 'GET', `/backups/${made.name}/download`)).arrayBuffer());
    const res = await call('admin', 'POST', '/backups/upload', fileForm(buf));
    expect(res.status).toBe(201);
    const got = (await res.json()) as Item;
    expect(got.kind).toBe('uploaded');
    expect(got.original?.kind).toBe('manual');
  });

  it('чужий або змінений файл не приймається і в список не потрапляє', async () => {
    const before = ((await (await call('admin', 'GET', '/backups')).json()) as { items: Item[] }).items.length;
    const foreign = gzipSync(Buffer.from('-- PostgreSQL database dump\nSELECT 1;\n'));
    const r1 = await call('admin', 'POST', '/backups/upload', fileForm(foreign));
    expect(r1.status).toBe(422);
    expect(((await r1.json()) as { error: string }).error).toBe('backup_not_ours');
    const made = (await (await call('admin', 'POST', '/backups')).json()) as Item;
    const buf = Buffer.from(await (await call('admin', 'GET', `/backups/${made.name}/download`)).arrayBuffer());
    buf[40] ^= 1;
    expect((await call('admin', 'POST', '/backups/upload', fileForm(buf))).status).toBe(422);
    expect(((await (await call('admin', 'GET', '/backups')).json()) as { items: Item[] }).items.length).toBe(before + 1);
  });

  it('відновлення без слова-підтвердження відмовляє, невідома копія — 404, шлях замість імені — 404', async () => {
    const made = (await (await call('admin', 'GET', '/backups')).json()) as { items: Item[] };
    expect((await call('admin', 'POST', `/backups/${made.items[0].name}/restore`, { confirm: 'так' })).status).toBe(400);
    expect((await call('admin', 'POST', '/backups/kontrol-2020-01-01_000000-daily.sql.gz/restore', { confirm: 'ВІДНОВИТИ' })).status).toBe(404);
    expect((await call('admin', 'GET', '/backups/..%2F.env/download')).status).toBe(404);
  });
}, 60_000);

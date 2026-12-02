import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../core/prisma';
import { signToken } from '../core/auth';
import { invalidateUnitTree } from '../modules/units';
import { createApp } from '../app';

/*
 * Журнал дій наскрізно (ADR-0029): бачить лише адміністратор; зміна і запис — разом;
 * пароль — лише факт; запис неможливо змінити чи видалити навіть напряму в базі.
 * Записи журналу після тесту лишаються — так і задумано: видалити їх не дає тригер.
 */
const run = process.env.INTEGRATION === '1';
const tag = `aud${Date.now()}`;

let server: Server;
let base = '';
const ids: Record<string, string> = {};
const as = (who: string) => ({ Authorization: `Bearer ${signToken(ids[who], 0)}`, 'Content-Type': 'application/json' });
const send = (who: string, method: string, path: string, body?: unknown) =>
  fetch(`${base}/api${path}`, { method, headers: as(who), body: body === undefined ? undefined : JSON.stringify(body) });

type Entry = { actorName: string; area: string; action: string; targetName: string; changes: { field: string; from: unknown; to: unknown }[] };
const journal = async (query = '') => ((await (await send('admin', 'GET', `/audit?q=${encodeURIComponent(tag)}${query}`)).json()) as { items: Entry[] }).items;

describe.skipIf(!run)('журнал дій на реальній базі (ADR-0029)', () => {
  beforeAll(async () => {
    const unit = await prisma.unit.create({ data: { name: `${tag} Відділ` } });
    ids.unit = unit.id;
    const user = async (key: string, role: 'ADMIN' | 'DIRECTOR' | 'MANAGER' | 'MEMBER') => {
      ids[key] = (await prisma.user.create({ data: { login: `${tag}-${key}`, fullName: `${tag} ${key}`, role, unitId: role === 'MANAGER' || role === 'MEMBER' ? unit.id : null, passwordHash: 'x' } })).id;
    };
    await user('admin', 'ADMIN');
    await user('director', 'DIRECTOR');
    await user('manager', 'MANAGER');
    await user('member', 'MEMBER');
    invalidateUnitTree();
    server = createApp().listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server?.close();
    if (!run) return;
    await prisma.task.deleteMany({ where: { title: { startsWith: tag } } });
    await prisma.user.deleteMany({ where: { login: { startsWith: tag } } });
    await prisma.unit.deleteMany({ where: { name: { startsWith: tag } } });
  });

  it('журнал бачить лише адміністратор: директор, керівник і виконавець — 403', async () => {
    expect((await send('admin', 'GET', '/audit')).status).toBe(200);
    for (const who of ['director', 'manager', 'member']) expect((await send(who, 'GET', '/audit')).status).toBe(403);
  });

  it('зміна ролі й пароля: роль «було → стало», пароль — лише факт, без значення', async () => {
    expect((await send('admin', 'PATCH', `/users/${ids.member}`, { role: 'MANAGER', password: 'Secret-pass-1' })).status).toBe(200);
    const [e] = (await journal('&area=USERS')).filter((x) => x.targetName === `${tag} member`);
    expect(e).toMatchObject({ actorName: `${tag} admin`, action: 'update' });
    expect(e.changes).toEqual([
      { field: 'role', from: 'MEMBER', to: 'MANAGER' },
      { field: 'password', from: null, to: null },
    ]);
    expect(JSON.stringify(e)).not.toContain('Secret-pass-1');
  });

  it('завдання: створення й видалення — обидва в журналі, видалене лишає слід', async () => {
    const res = await send('manager', 'POST', '/tasks', { title: `${tag} завдання`, deadline: new Date(Date.now() + 864e5).toISOString(), assigneeIds: [ids.manager] });
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    expect((await send('manager', 'DELETE', `/tasks/${id}`)).status).toBe(204);
    const actions = (await journal('&area=TASKS')).map((x) => x.action);
    expect(actions).toEqual(['delete', 'create']);
  });

  it('запис неможливо змінити чи видалити навіть напряму в базі', async () => {
    const row = await prisma.auditEntry.findFirstOrThrow({ where: { targetName: `${tag} member` } });
    await expect(prisma.auditEntry.update({ where: { id: row.id }, data: { actorName: 'хтось інший' } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditEntry.delete({ where: { id: row.id } })).rejects.toThrow(/append-only/);
    expect(await prisma.auditEntry.findUnique({ where: { id: row.id } })).toMatchObject({ actorName: `${tag} admin` });
  });
});

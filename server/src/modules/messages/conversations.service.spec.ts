import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@prisma/client';

const convs = vi.hoisted(() => ({
  find: vi.fn(), findDirect: vi.fn(), listFor: vi.fn(), unread: vi.fn(), lastText: vi.fn(), create: vi.fn(), keysFor: vi.fn(), wrappedFor: vi.fn(),
  addWraps: vi.fn(), advanceEpoch: vi.fn(), addMember: vi.fn(), addMessage: vi.fn(), removeMember: vi.fn(), rename: vi.fn(), setMemberState: vi.fn(),
}));
const keys = vi.hoisted(() => ({ findMany: vi.fn() }));
const users = vi.hoisted(() => ({ countActiveByIds: vi.fn() }));
const live = vi.hoisted(() => ({ announce: vi.fn() }));
vi.mock('./messages.repository', () => ({ messagesRepository: convs }));
vi.mock('./message-keys.repository', () => ({ messageKeysRepository: keys }));
vi.mock('../users', () => ({ usersRepository: users }));
vi.mock('../live', () => live);
vi.mock('../../core/prisma', async (orig) => ({ ...(await orig<typeof import('../../core/prisma')>()), transaction: (fn: (db: object) => unknown) => fn({}) }));

const { conversationsService: svc } = await import('./conversations.service');

const u = (id: string, role = 'MEMBER') => ({ id, role, fullName: id }) as User;
const author = u('author');
const bondar = u('bondar');
const admin = u('admin', 'ADMIN');
const T = new Date('2026-12-04T10:00:00Z');
const member = (userId: string, over: Record<string, unknown> = {}) => ({
  userId, leftAt: null, joinedEpoch: 1, joinedAt: T, lastReadAt: T, muted: false, pushPending: false, user: { id: userId, fullName: userId, position: '', avatarAt: null, isActive: true }, ...over,
});
const group = (over: Record<string, unknown> = {}) => ({
  id: 'g1', kind: 'GROUP', title: 'Штаб', directKey: null, createdById: 'author', epoch: 1, needsRotation: false, lastMessageAt: T, createdAt: T,
  members: [member('author'), member('bondar'), member('savchuk')], ...over,
});
const wrap = (userId: string, keyVersion = 1) => ({ userId, keyVersion, ephPub: 'A', iv: 'B', ct: 'C' });
const withKeys = (...have: string[]) =>
  keys.findMany.mockImplementation(async (ids: string[]) => have.filter((id) => ids.includes(id)).map((userId) => ({ userId, publicKey: 'P', keyVersion: 1 })));

beforeEach(() => {
  vi.clearAllMocks();
  convs.find.mockResolvedValue(group());
  convs.unread.mockResolvedValue(0);
  convs.findDirect.mockResolvedValue(null);
  convs.lastText.mockResolvedValue(null);
  convs.keysFor.mockResolvedValue([]);
  convs.wrappedFor.mockResolvedValue(new Map());
  convs.advanceEpoch.mockResolvedValue(true);
  convs.create.mockImplementation(async (d: { kind: string }) => group({ kind: d.kind }));
  users.countActiveByIds.mockImplementation(async (ids: string[]) => ids.length);
  withKeys('author', 'bondar', 'savchuk', 'new');
});

describe('хто бачить розмову', () => {
  it('не учасник і адміністратор — 404, як ніби розмови немає', async () => {
    await expect(svc.get(admin, 'g1')).rejects.toMatchObject({ status: 404 });
    await expect(svc.get(u('stranger'), 'g1')).rejects.toMatchObject({ status: 404 });
  });
  it('той, хто вийшов, — теж 404', async () => {
    convs.find.mockResolvedValue(group({ members: [member('author'), member('bondar', { leftAt: T })] }));
    await expect(svc.get(bondar, 'g1')).rejects.toMatchObject({ status: 404 });
  });
  it('учасник отримує лише свої ключі з епохи, коли приєднався', async () => {
    convs.find.mockResolvedValue(group({ epoch: 3, members: [member('author'), member('bondar', { joinedEpoch: 2 })] }));
    await svc.get(bondar, 'g1');
    expect(convs.keysFor).toHaveBeenCalledWith('g1', 'bondar', 2);
  });
  it('missing — ті, кому ключ поточної епохи ще не загорнуто', async () => {
    convs.wrappedFor.mockResolvedValue(new Map([['author', 1], ['bondar', 1]]));
    const r = await svc.get(bondar, 'g1');
    expect(r.missing.map((k) => k.userId)).toEqual(['savchuk']);
  });
});

describe('створення', () => {
  it('одна людина — розмова двох; повторно — та сама, без нових ключів', async () => {
    withKeys('author', 'bondar');
    await svc.create(author, { memberIds: ['bondar'], title: '', wraps: [wrap('author'), wrap('bondar')] });
    expect(convs.create.mock.calls[0][0]).toMatchObject({ kind: 'DIRECT', directKey: 'author:bondar', memberIds: ['author', 'bondar'] });
    convs.findDirect.mockResolvedValue(group({ kind: 'DIRECT' }));
    const again = await svc.create(bondar, { memberIds: ['author'], title: '', wraps: [] });
    expect(again.created).toBe(false);
    expect(convs.create).toHaveBeenCalledTimes(1);
  });
  it('група без назви — 400; неіснуюча чи неактивна людина — 400', async () => {
    await expect(svc.create(author, { memberIds: ['bondar', 'savchuk'], title: '', wraps: [] })).rejects.toMatchObject({ code: 'group_title' });
    users.countActiveByIds.mockResolvedValue(1);
    await expect(svc.create(author, { memberIds: ['bondar', 'ghost'], title: 'Штаб', wraps: [] })).rejects.toMatchObject({ code: 'members' });
  });
  it('без власного ключа — 409 no_key', async () => {
    withKeys('bondar');
    await expect(svc.create(author, { memberIds: ['bondar'], title: '', wraps: [wrap('bondar')] })).rejects.toMatchObject({ code: 'no_key' });
  });
  it('ключ загорнуто не всім або сторонньому — 409 wraps_stale', async () => {
    await expect(svc.create(author, { memberIds: ['bondar', 'savchuk'], title: 'Штаб', wraps: [wrap('author'), wrap('bondar')] })).rejects.toMatchObject({ code: 'wraps_stale' });
    await expect(
      svc.create(author, { memberIds: ['bondar', 'savchuk'], title: 'Штаб', wraps: [wrap('author'), wrap('bondar'), wrap('savchuk'), wrap('spy')] }),
    ).rejects.toMatchObject({ code: 'wraps_stale' });
    expect(convs.create).not.toHaveBeenCalled();
  });
});

describe('керування групою', () => {
  const add = { userId: 'new', epoch: 2, wraps: ['author', 'bondar', 'savchuk', 'new'].map((id) => wrap(id)) };
  it('додає лише автор — 403 іншому учасникові, 404 адміністраторові', async () => {
    await expect(svc.addMember(bondar, 'g1', add)).rejects.toMatchObject({ status: 403 });
    await expect(svc.addMember(admin, 'g1', add)).rejects.toMatchObject({ status: 404 });
    expect(convs.addMember).not.toHaveBeenCalled();
  });
  it('новий учасник — нова епоха, читає з неї', async () => {
    await svc.addMember(author, 'g1', add);
    expect(convs.advanceEpoch).toHaveBeenCalledWith('g1', 1, {});
    expect(convs.addMember).toHaveBeenCalledWith('g1', 'new', 2, {});
  });
  it('стара епоха чи хтось уже додав паралельно — 409', async () => {
    await expect(svc.addMember(author, 'g1', { ...add, epoch: 3 })).rejects.toMatchObject({ code: 'epoch_stale' });
    convs.advanceEpoch.mockResolvedValue(false);
    await expect(svc.addMember(author, 'g1', add)).rejects.toMatchObject({ code: 'epoch_stale' });
  });
  it('перейменовує лише автор', async () => {
    await expect(svc.rename(bondar, 'g1', 'Нова')).rejects.toMatchObject({ status: 403 });
    await svc.rename(author, 'g1', 'Нова');
    expect(convs.rename).toHaveBeenCalledWith('g1', 'Нова', {});
  });
  it('вийти може будь-хто; прибрати іншого — лише автор', async () => {
    await svc.removeMember(bondar, 'g1', 'bondar');
    expect(convs.addMessage.mock.calls[0][0]).toMatchObject({ kind: 'MEMBER_LEFT', targetId: 'bondar' });
    await expect(svc.removeMember(bondar, 'g1', 'savchuk')).rejects.toMatchObject({ status: 403 });
    await svc.removeMember(author, 'g1', 'savchuk');
    expect(convs.addMessage.mock.calls[1][0]).toMatchObject({ kind: 'MEMBER_REMOVED', targetId: 'savchuk' });
  });
  it('з розмови двох не виходять', async () => {
    convs.find.mockResolvedValue(group({ kind: 'DIRECT', members: [member('author'), member('bondar')] }));
    await expect(svc.removeMember(bondar, 'g1', 'bondar')).rejects.toMatchObject({ status: 403 });
  });
});

describe('свій стан', () => {
  it('прочитано знімає й відкладений push', async () => {
    await svc.setState(bondar, 'g1', { read: true });
    expect(convs.setMemberState).toHaveBeenCalledWith('g1', 'bondar', expect.objectContaining({ pushPending: false }));
  });
});

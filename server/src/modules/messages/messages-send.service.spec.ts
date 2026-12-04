import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@prisma/client';

const convs = vi.hoisted(() => ({
  find: vi.fn(), page: vi.fn(), addMessage: vi.fn(), setMemberState: vi.fn(), markPending: vi.fn(), wrappedFor: vi.fn(), addWraps: vi.fn(),
  advanceEpoch: vi.fn(), lastText: vi.fn(), keysFor: vi.fn(),
}));
const keys = vi.hoisted(() => ({ findMany: vi.fn() }));
const notif = vi.hoisted(() => ({ decideMessagePush: vi.fn(), sendMessagePush: vi.fn() }));
const live = vi.hoisted(() => ({ announce: vi.fn() }));
vi.mock('./messages.repository', () => ({ messagesRepository: convs }));
vi.mock('./message-keys.repository', () => ({ messageKeysRepository: keys }));
vi.mock('../notifications', () => notif);
vi.mock('../users', () => ({ usersRepository: {} }));
vi.mock('../live', () => live);
vi.mock('../../core/prisma', async (orig) => ({ ...(await orig<typeof import('../../core/prisma')>()), transaction: (fn: (db: object) => unknown) => fn({}) }));

const { messagesSendService: svc } = await import('./messages-send.service');

const u = (id: string, role = 'MEMBER') => ({ id, role }) as User;
const T = new Date('2026-12-04T10:00:00Z');
const member = (userId: string, over: Record<string, unknown> = {}) => ({ userId, leftAt: null, joinedEpoch: 1, lastReadAt: T, muted: false, user: { fullName: `ПІБ ${userId}` }, ...over });
const conv = (over: Record<string, unknown> = {}) => ({
  id: 'c1', kind: 'GROUP', title: 'Штаб', createdById: 'a', epoch: 2, needsRotation: false, createdAt: T,
  members: [member('a'), member('b'), member('m', { muted: true }), member('gone', { leftAt: T })], ...over,
});
const msg = { conversationId: 'c1', senderId: 'a', kind: 'TEXT', epoch: 2, iv: 'iv', body: 'ct' };

beforeEach(() => {
  vi.clearAllMocks();
  convs.find.mockResolvedValue(conv());
  convs.addMessage.mockImplementation(async (d: object) => ({ id: 'm1', targetId: null, createdAt: T, ...d }));
  convs.advanceEpoch.mockResolvedValue(true);
  convs.wrappedFor.mockResolvedValue(new Map([['a', 1]]));
  notif.decideMessagePush.mockResolvedValue({ send: ['b'], later: [], skip: [] });
  keys.findMany.mockResolvedValue([{ userId: 'a', keyVersion: 1 }, { userId: 'b', keyVersion: 1 }]);
});

describe('надсилання', () => {
  it('не учасник і адміністратор — 404; шифр не зберігається', async () => {
    await expect(svc.send(u('admin', 'ADMIN'), 'c1', { epoch: 2, iv: 'iv', body: 'ct' })).rejects.toMatchObject({ status: 404 });
    await expect(svc.send(u('gone'), 'c1', { epoch: 2, iv: 'iv', body: 'ct' })).rejects.toMatchObject({ status: 404 });
    expect(convs.addMessage).not.toHaveBeenCalled();
  });
  it('після зміни складу — 409 rotate_required; стара епоха — 409 epoch_stale', async () => {
    convs.find.mockResolvedValueOnce(conv({ needsRotation: true }));
    await expect(svc.send(u('a'), 'c1', { epoch: 2, iv: 'iv', body: 'ct' })).rejects.toMatchObject({ code: 'rotate_required' });
    await expect(svc.send(u('a'), 'c1', { epoch: 1, iv: 'iv', body: 'ct' })).rejects.toMatchObject({ code: 'epoch_stale' });
  });
  it('push — іншим активним учасникам, крім тих, хто вимкнув звук; тихі години відкладають', async () => {
    notif.decideMessagePush.mockResolvedValue({ send: [], later: ['b'], skip: [] });
    await svc.send(u('a'), 'c1', { epoch: 2, iv: 'iv', body: 'ct' });
    expect(convs.addMessage).toHaveBeenCalledWith(msg);
    expect(notif.decideMessagePush).toHaveBeenCalledWith(['b']);
    expect(convs.markPending).toHaveBeenCalledWith('c1', ['b']);
  });
  it('збій push не ламає надсилання', async () => {
    notif.decideMessagePush.mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(svc.send(u('a'), 'c1', { epoch: 2, iv: 'iv', body: 'ct' })).resolves.toMatchObject({ message: { id: 'm1' } });
  });
});

describe('епохи', () => {
  it('ротація — лише коли потрібна і лише на наступну', async () => {
    const wraps = ['a', 'b', 'm'].map((userId) => ({ userId, keyVersion: 1, ephPub: 'E', iv: 'I', ct: 'C' }));
    keys.findMany.mockResolvedValue(['a', 'b', 'm'].map((userId) => ({ userId, keyVersion: 1 })));
    await expect(svc.rotate(u('a'), 'c1', { epoch: 3, wraps })).rejects.toMatchObject({ code: 'epoch_stale' });
    convs.find.mockResolvedValue(conv({ needsRotation: true }));
    await svc.rotate(u('a'), 'c1', { epoch: 3, wraps });
    expect(convs.addWraps).toHaveBeenCalledWith('c1', 3, wraps, {});
  });
  it('ротація з ключем для того, хто вийшов, — 409', async () => {
    convs.find.mockResolvedValue(conv({ needsRotation: true }));
    keys.findMany.mockResolvedValue(['a', 'b', 'm'].map((userId) => ({ userId, keyVersion: 1 })));
    const wraps = ['a', 'b', 'm', 'gone'].map((userId) => ({ userId, keyVersion: 1, ephPub: 'E', iv: 'I', ct: 'C' }));
    await expect(svc.rotate(u('a'), 'c1', { epoch: 3, wraps })).rejects.toMatchObject({ code: 'wraps_stale' });
  });
  it('догорнути — лише учасникам без ключа поточної епохи', async () => {
    const w = (userId: string) => ({ userId, keyVersion: 1, ephPub: 'E', iv: 'I', ct: 'C' });
    await svc.fill(u('a'), 'c1', { epoch: 2, wraps: [w('b')] });
    expect(convs.addWraps).toHaveBeenCalledWith('c1', 2, [w('b')]);
    await expect(svc.fill(u('a'), 'c1', { epoch: 2, wraps: [w('a')] })).rejects.toMatchObject({ code: 'wraps' });
    await expect(svc.fill(u('a'), 'c1', { epoch: 2, wraps: [w('gone')] })).rejects.toMatchObject({ code: 'wraps' });
  });
});

describe('для service worker', () => {
  it('ім’я автора й шифр останнього чужого повідомлення; своє — без шифру', async () => {
    convs.lastText.mockResolvedValue({ id: 'm1', createdAt: T, targetId: null, ...msg });
    convs.keysFor.mockResolvedValue([{ epoch: 2, keyVersion: 1, ephPub: 'E', iv: 'I', ct: 'C' }]);
    const r = await svc.peek(u('b'), 'c1');
    expect(r).toMatchObject({ from: 'ПІБ a', title: 'Штаб', message: { body: 'ct' }, key: { epoch: 2 } });
    expect((await svc.peek(u('a'), 'c1')).message).toBeNull();
    await expect(svc.peek(u('admin', 'ADMIN'), 'c1')).rejects.toMatchObject({ status: 404 });
  });
});

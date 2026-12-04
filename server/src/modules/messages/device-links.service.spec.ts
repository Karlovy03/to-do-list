import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@prisma/client';

const keys = vi.hoisted(() => ({ find: vi.fn(), createLink: vi.fn(), findLink: vi.fn(), openLinks: vi.fn(), advanceLink: vi.fn() }));
const live = vi.hoisted(() => ({ announce: vi.fn() }));
vi.mock('./message-keys.repository', () => ({ messageKeysRepository: keys }));
vi.mock('../live', () => live);

const { deviceLinksService: svc, linkCommit } = await import('./device-links.service');

const me = { id: 'bondar' } as User;
const T = new Date('2026-12-04T10:00:00Z');
const link = (over: Record<string, unknown> = {}) => ({ id: 'l1', userId: 'bondar', label: 'Телефон', commit: linkCommit('NEW'), oldPub: null, newPub: null, sealed: null, status: 'WAITING', createdAt: T, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  keys.find.mockResolvedValue({ userId: 'bondar' });
  keys.findLink.mockResolvedValue(link());
  keys.advanceLink.mockResolvedValue(true);
});

describe('підключення пристрою', () => {
  it('без ключа облікового запису підключати нічого — 409', async () => {
    keys.find.mockResolvedValue(null);
    await expect(svc.create(me, 'Телефон', 'c')).rejects.toMatchObject({ code: 'no_key' });
  });
  it('чужий чи прострочений запит — 404', async () => {
    keys.findLink.mockResolvedValue(null);
    await expect(svc.offer(me, 'l1', 'OLD')).rejects.toMatchObject({ status: 404 });
  });
  it('кроки лише по порядку: крок не з того стану — 409', async () => {
    keys.advanceLink.mockResolvedValue(false);
    await expect(svc.seal(me, 'l1', { ephPub: 'e', iv: 'i', ct: 'c' })).rejects.toMatchObject({ code: 'link_state' });
  });
  it('розкритий ключ має збігтися з зафіксованим — інакше 409 і крок не робиться', async () => {
    await expect(svc.reveal(me, 'l1', 'OTHER')).rejects.toMatchObject({ code: 'link_commit' });
    expect(keys.advanceLink).not.toHaveBeenCalled();
    await svc.reveal(me, 'l1', 'NEW');
    expect(keys.advanceLink).toHaveBeenCalledWith('l1', 'OFFERED', { newPub: 'NEW', status: 'REVEALED' });
  });
  it('сигнал — лише своїм пристроям', async () => {
    await svc.offer(me, 'l1', 'OLD');
    const audience = live.announce.mock.calls[0][1] as (v: { id: string }) => boolean;
    expect(audience({ id: 'bondar' })).toBe(true);
    expect(audience({ id: 'admin' })).toBe(false);
  });
});

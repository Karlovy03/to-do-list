import type { User } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

const feed = vi.hoisted(() => ({ list: vi.fn(), unreadCount: vi.fn().mockResolvedValue(3) }));
vi.mock('./feed.repository', () => ({ feedRepository: feed, FEED_PAGE: 50 }));
vi.mock('./push/dispatcher', () => ({ pushToUser: vi.fn() }));
vi.mock('./subscriptions.repository', () => ({ subscriptionsRepository: {} }));
vi.mock('./reminders/reminders.repository', () => ({ remindersRepository: {} }));
vi.mock('../live', () => ({ announce: vi.fn() }));

const { notificationsService } = await import('./notifications.service');
const { feedQuery } = await import('./notifications.schemas');

const me = { id: 'u1' } as User;
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `n${i}` }));

describe('стрічка порціями (панель дзвіночка)', () => {
  it('порція 20: бере 21, щоб знати, чи є ще; лише свої сповіщення', async () => {
    feed.list.mockResolvedValueOnce(rows(21));
    const q = feedQuery.parse({ limit: '20' });
    const r = await notificationsService.feed(me, q.offset, q.limit);
    expect(feed.list).toHaveBeenLastCalledWith('u1', 0, 20);
    expect(r.items).toHaveLength(20);
    expect(r).toMatchObject({ hasMore: true, unread: 3 });
  });

  it('без параметра — 50, як раніше; більше 50 чи менше 10 не приймається', () => {
    expect(feedQuery.parse({}).limit).toBe(50);
    expect(feedQuery.safeParse({ limit: '100' }).success).toBe(false);
    expect(feedQuery.safeParse({ limit: '5' }).success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import type { AppNotification, Feed } from '@/shared/api/types';
import { readLocally } from './useFeed';

const n = (id: string, read = false): AppNotification => ({
  id, taskId: null, eventId: null, kind: 'ASSIGNED', title: id, body: '', readAt: read ? '2026-12-02T08:00:00.000Z' : null, createdAt: '2026-12-02T08:00:00.000Z',
});
const feed: Feed = { items: [n('a'), n('b'), n('c', true)], unread: 5, hasMore: true };

describe('«Прочитано» одразу, без очікування сервера', () => {
  it('одне сповіщення: знімається позначка, лічильник −1', () => {
    const next = readLocally(feed, ['a']);
    expect(next.items.map((x) => !!x.readAt)).toEqual([true, false, true]);
    expect(next.unread).toBe(4);
  });

  it('«Прочитати всі» — лічильник нуль, навіть коли частина за межами порції', () => {
    const next = readLocally(feed);
    expect(next.items.every((x) => x.readAt)).toBe(true);
    expect(next.unread).toBe(0);
  });

  it('уже прочитане лічильник не зменшує', () => {
    expect(readLocally(feed, ['c']).unread).toBe(5);
  });
});

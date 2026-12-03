import { useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import type { Feed } from '@/shared/api/types';
import { useOffsetPages } from '@/shared/hooks/useOffsetPages';
import { useRefetchInterval } from '@/shared/live/LiveContext';
import { notificationKeys, notificationsApi } from '../api/notifications.api';

/** Порція панелі дзвіночка (рішення 02.12): по 20 */
export const FEED_STEP = 20;

/** Стрічка сповіщень: одразу — з живого потоку (ADR-0021), страховка — опитування й повернення у вкладку */
export const useFeed = () => useQuery({ queryKey: notificationKeys.feed, queryFn: () => notificationsApi.feed(), refetchInterval: useRefetchInterval(60_000) });

export const useUnread = () => useFeed().data?.unread ?? 0;

/** Стрічка порціями — для панелі дзвіночка; вантажиться, лише поки панель відкрита */
export const useFeedPages = () =>
  useOffsetPages({ queryKey: [...notificationKeys.feed, 'pages'], fetchPage: (offset) => notificationsApi.feed(offset, FEED_STEP), refetchInterval: useRefetchInterval(60_000) });

/** Прочитане на місці: позначки знімаються, лічильник зменшується — ще до відповіді сервера */
export function readLocally(feed: Feed, ids?: string[]): Feed {
  const now = new Date().toISOString();
  let read = 0;
  const items = feed.items.map((n) => {
    if (n.readAt || (ids && !ids.includes(n.id))) return n;
    read++;
    return { ...n, readAt: now };
  });
  return { ...feed, items, unread: ids ? Math.max(0, feed.unread - read) : 0 };
}

export function useMarkRead() {
  const qc = useQueryClient();
  const pagesKey = [...notificationKeys.feed, 'pages'];
  return useMutation({
    mutationFn: (ids?: string[]) => notificationsApi.markRead(ids),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: notificationKeys.feed });
      const feed = qc.getQueryData<Feed>(notificationKeys.feed);
      const pages = qc.getQueryData<InfiniteData<Feed>>(pagesKey);
      if (feed) qc.setQueryData<Feed>(notificationKeys.feed, readLocally(feed, ids));
      if (pages) qc.setQueryData<InfiniteData<Feed>>(pagesKey, { ...pages, pages: pages.pages.map((p) => readLocally(p, ids)) });
      return { feed, pages };
    },
    onError: (_e, _ids, ctx) => {
      if (ctx?.feed) qc.setQueryData(notificationKeys.feed, ctx.feed);
      if (ctx?.pages) qc.setQueryData(pagesKey, ctx.pages);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.feed }),
  });
}

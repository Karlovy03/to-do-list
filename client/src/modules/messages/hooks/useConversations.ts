import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { messageKeys, messagesApi } from '../api/messages.api';

/** Список розмов і загальна кількість непрочитаних: «без сповіщень» лічильник не знімає (Figma 116) */
export function useConversations(enabled = true) {
  const q = useQuery({ queryKey: messageKeys.list, queryFn: () => messagesApi.list().then((r) => r.conversations), enabled, staleTime: 30_000 });
  const unread = useMemo(() => (q.data ?? []).reduce((n, c) => n + c.unread, 0), [q.data]);
  return { ...q, unread };
}

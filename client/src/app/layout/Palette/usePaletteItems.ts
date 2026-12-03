import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useMarkCheckIn, useMyCheckIn } from '@/modules/absences';
import { tasksApi } from '@/modules/tasks';
import type { Me, Task } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { formatDeadline } from '@/shared/lib/time';
import { SIDEBAR_NAV, visible } from '../navItems';
import { matches, type PaletteItem } from './palette';

const TASKS_SHOWN = 5;

interface Options {
  me: Me;
  query: string;
  onCreate: () => void;
  /** бічна панель є лише на комп'ютері */
  sidebar: { collapsed: boolean; toggle: () => void } | null;
}

/** Що бачить палітра: знайдені завдання (у межах видимості — сервер), розділи меню й дії (Figma 97) */
export function usePaletteItems({ me, query, onCreate, sidebar }: Options) {
  const navigate = useNavigate();
  const q = useDebounced(query.trim(), 200);
  const tasks = useQuery({
    queryKey: ['tasks', 'palette', q],
    queryFn: () => tasksApi.list({ scope: 'all', status: 'all', q, limit: 10 }),
    enabled: q.length >= 2,
    staleTime: 30_000,
  });
  const checkIn = useMyCheckIn();
  const mark = useMarkCheckIn();
  const pending = !!checkIn.data && checkIn.data.required && !checkIn.data.checkIn && !checkIn.data.absent;

  const found: PaletteItem[] =
    q.length >= 2
      ? (tasks.data?.items ?? []).slice(0, TASKS_SHOWN).map((task) => ({
          id: `t-${task.id}`,
          group: 'tasks',
          title: task.title,
          sub: taskSub(task),
          icon: task.control ? 'shieldCheck' : 'list',
          run: () => navigate(closed(task) ? `/archive/t/${task.id}` : `/t/${task.id}`),
        }))
      : [];

  const sections: PaletteItem[] = visible(SIDEBAR_NAV, me.role)
    .map((n): PaletteItem => ({ id: `s-${n.to}`, group: 'sections', title: t(n.label), sub: t('app.palette.page'), icon: n.icon, run: () => navigate(n.to) }))
    .filter((i) => matches(i.title, query));

  const actions: PaletteItem[] = [
    { id: 'a-new', group: 'actions' as const, title: t('app.palette.new_task'), hint: 'N', icon: 'plus' as const, run: onCreate },
    ...(pending
      ? [{ id: 'a-checkin', group: 'actions' as const, title: t('app.palette.check_in'), icon: 'check' as const, run: () => mark.mutate({ status: 'AT_WORK', note: '' }) }]
      : []),
    ...(sidebar
      ? [{ id: 'a-sidebar', group: 'actions' as const, title: t(sidebar.collapsed ? 'app.palette.expand' : 'app.palette.collapse'), hint: 'Ctrl B', icon: 'sidebar' as const, run: sidebar.toggle }]
      : []),
  ].filter((i) => matches(i.title, query));

  return { items: [...found, ...sections, ...actions], searching: q.length >= 2 && tasks.isFetching };
}

const closed = (task: Task) => task.status === 'DONE' || task.status === 'CANCELLED';

/** «На контролі · сьогодні, 18:00» або «В архіві · виконано 28 листопада» */
function taskSub(task: Task) {
  if (closed(task)) return `${t('app.palette.archived')} · ${t(`tasks.status.${task.status}`).toLocaleLowerCase('uk')} ${formatDeadline(task.completedAt ?? task.deadline)}`;
  return [task.control && t('app.palette.on_control'), formatDeadline(task.deadline)].filter(Boolean).join(' · ');
}

function useDebounced(value: string, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TodayCard } from '@/modules/absences';
import { useSession } from '@/modules/auth';
import { errorText } from '@/shared/api/errors';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { Empty, ErrorState, ListDetail, LoadMore } from '@/shared/ui';
import type { Scope } from '../../api/tasks.api';
import { ArchiveLink } from '../../components/TasksHeader/ArchiveLink';
import { TaskDetail } from '../../components/TaskDetail/TaskDetail';
import { TaskList } from '../../components/TaskList/TaskList';
import { TaskSkeleton } from '../../components/TaskSkeleton/TaskSkeleton';
import { TasksHeader } from '../../components/TasksHeader/TasksHeader';
import { useDeferredDone } from '../../hooks/useDeferredDone';
import { useSummary, useTaskList } from '../../hooks/useTasks';
import { pageSize, scopePath } from '../../lib/paths';

const EMPTY: Record<Scope, string> = { mine: 'empty', controlled: 'empty_controlled', authored: 'empty_authored', all: 'empty' };

/**
 * Робочий список або «Архів» виконаних. Вибране завдання живе в адресі (…/t/:taskId):
 * на телефоні — окремий екран, ширше — шаром поверх списку на всю ширину (Figma 92, кадри А).
 */
export function TasksPage({ scope, archive = false }: { scope: Scope; archive?: boolean }) {
  const { taskId } = useParams();
  const { me } = useSession();
  const navigate = useNavigate();
  const wc = useWindowClass();
  const wide = wc === 'md' || wc === 'lg';
  const step = pageSize(!wide);
  const list = useTaskList({ scope, status: archive ? 'done' : 'open', limit: step });
  const summary = useSummary();
  const deferred = useDeferredDone();
  const base = scopePath(scope, archive);
  useFocusReturn(taskId);

  if (!me) return null;

  const content = list.isLoading ? (
    <TaskSkeleton grid={wide} />
  ) : list.error ? (
    <ErrorState message={errorText(list.error)} onRetry={() => void list.refetch()} />
  ) : list.items.length === 0 ? (
    archive ? (
      <Empty icon="archive" title={t('tasks.list.archive_empty')} hint={t('tasks.list.archive_hint')} />
    ) : (
      <Empty icon="inbox" title={t(`tasks.list.${EMPTY[scope]}`)} hint={scope === 'mine' ? t('tasks.list.empty_hint') : undefined} />
    )
  ) : (
    <>
      <TaskList
        tasks={list.items}
        base={base === '/' ? '' : base}
        selectedId={taskId}
        compact={wc === 'xs'}
        grid={wide}
        hidden={deferred.pending}
        onSwipeDone={archive ? undefined : deferred.markDone}
      />
      {list.hasMore && <LoadMore step={step} onClick={list.loadMore} busy={list.loadingMore} />}
    </>
  );

  return (
    <ListDetail
      wide={wide}
      list={
        <>
          <TasksHeader scope={scope} role={me.role} summary={summary.data} archive={archive} today={scope === 'mine' && !archive ? <TodayCard me={me} /> : undefined} />
          {content}
          {!archive && !wide && !list.isLoading && <ArchiveLink to={scopePath(scope, true)} />}
        </>
      }
      detail={taskId ? <TaskDetail key={taskId} id={taskId} back={base} /> : null}
      placeholder={{ icon: 'list', title: t('tasks.detail.select_hint') }}
      layer={{ label: t('tasks.detail.layer_label'), onClose: () => navigate(base, { preventScrollReset: true }) }}
    />
  );
}

/** Після закриття шару фокус повертається на ту саму картку — людина там, де була */
function useFocusReturn(taskId: string | undefined) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!taskId && last.current) {
      const card = document.querySelector<HTMLElement>(`a[href$="/t/${CSS.escape(last.current)}"]`);
      card?.focus({ preventScroll: true });
    }
    last.current = taskId;
  }, [taskId]);
}

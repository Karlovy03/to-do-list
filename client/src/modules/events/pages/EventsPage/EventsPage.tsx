import { useNavigate, useParams } from 'react-router-dom';
import { errorText } from '@/shared/api/errors';
import { useFocusReturn } from '@/shared/hooks/useFocusReturn';
import { listPageSize, useListView } from '@/shared/hooks/useListView';
import { useNow } from '@/shared/hooks/useNow';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { formatLongDate } from '@/shared/lib/time';
import { ArchiveLink, ArchiveLinkBottom, BackLink, Empty, ErrorState, ListDetail, ListSkeleton, LoadMore, PageHeader, ViewSwitch } from '@/shared/ui';
import { EventDetail } from '../../components/EventDetail/EventDetail';
import { EventList } from '../../components/EventList/EventList';
import { EventTable } from '../../components/EventTable/EventTable';
import { useEventList } from '../../hooks/useEvents';
import { eventsBase } from '../../lib/paths';
import css from './EventsPage.module.css';

/**
 * Найближчі заходи або «Архів» тих, що минули (замість вкладки «Минулі», Figma 95).
 * Вибраний захід — в адресі (…/e/:eventId): на телефоні окремий екран, ширше — шаром поверх списку.
 */
export function EventsPage({ archive = false }: { archive?: boolean }) {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const wc = useWindowClass();
  const wide = wc === 'md' || wc === 'lg';
  const now = useNow();
  const [view, setView] = useListView('kt_view_events');
  const step = listPageSize(!wide, view);
  const list = useEventList(archive ? 'past' : 'upcoming', step);
  const base = eventsBase(archive);
  useFocusReturn(eventId, 'e');

  const content = list.isLoading ? (
    <ListSkeleton grid={wide} low />
  ) : list.error ? (
    <ErrorState message={errorText(list.error)} onRetry={() => void list.refetch()} />
  ) : list.items.length === 0 ? (
    archive ? (
      <Empty icon="archive" title={t('events.list.archive_empty')} hint={t('events.list.archive_hint')} />
    ) : (
      <Empty icon="event" title={t('events.list.empty')} hint={t('events.list.empty_hint')} />
    )
  ) : (
    <>
      {view === 'table' ? (
        <EventTable events={list.items} base={base} selectedId={eventId} keepScroll={wide} now={now} />
      ) : (
        <EventList events={list.items} base={base} selectedId={eventId} compact={wc === 'xs'} grid={wide} now={now} />
      )}
      {list.hasMore && <LoadMore step={step} onClick={list.loadMore} busy={list.loadingMore} />}
    </>
  );

  const eyebrow = archive ? <BackLink to={eventsBase()} label={t('events.list.title')} /> : formatLongDate(now);

  return (
    <ListDetail
      wide={wide}
      list={
        <>
          <div className={css.head}>
            <PageHeader eyebrow={eyebrow} title={archive ? t('events.list.archive_title') : t('events.list.title')} />
            <div className={css.right}>
              <ViewSwitch value={view} onChange={setView} />
              {!archive && <ArchiveLink to={eventsBase(true)} label={t('events.list.archive')} />}
            </div>
          </div>
          {content}
          {!archive && !wide && !list.isLoading && <ArchiveLinkBottom to={eventsBase(true)} label={t('events.list.archive_more')} />}
        </>
      }
      detail={eventId ? <EventDetail key={eventId} id={eventId} back={base} /> : null}
      placeholder={{ icon: 'event', title: t('events.detail.select_hint') }}
      layer={{ label: t('events.detail.layer_label'), onClose: () => navigate(base, { preventScrollReset: true }) }}
    />
  );
}

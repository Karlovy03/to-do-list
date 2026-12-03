import { errorText } from '@/shared/api/errors';
import { pluralForm } from '@/shared/lib/plural';
import { t } from '@/shared/lib/texts';
import { dayKey } from '@/shared/lib/time';
import { Empty, ErrorState, ListSkeleton, LoadMore } from '@/shared/ui';
import { FEED_STEP, useFeedPages, useMarkRead } from '../../hooks/useFeed';
import { NotificationCard } from '../NotificationCard/NotificationCard';
import css from './FeedList.module.css';

/** Вміст панелі дзвіночка (Figma кадри Д): «N нових» і «Прочитати всі», групи «Сьогодні» / «Раніше», порції по 20 */
export function FeedList({ heading }: { heading: boolean }) {
  const feed = useFeedPages();
  const markRead = useMarkRead();
  const unread = feed.first?.unread ?? 0;
  const today = dayKey(new Date());
  const groups = [
    { id: 'today', items: feed.items.filter((n) => dayKey(new Date(n.createdAt)) === today) },
    { id: 'earlier', items: feed.items.filter((n) => dayKey(new Date(n.createdAt)) !== today) },
  ].filter((g) => g.items.length > 0);

  return (
    <div className={css.feed}>
      <div className={css.head}>
        {heading && <h2 className={css.title}>{t('notifications.list.title')}</h2>}
        <span className={css.count}>{unread ? `${unread} ${t(`notifications.list.new_${pluralForm(unread)}`)}` : t('notifications.list.all_read')}</span>
        {unread > 0 && (
          <button type="button" className={css.all} onClick={() => markRead.mutate(undefined)}>
            {t('notifications.list.mark_all')}
          </button>
        )}
      </div>
      <div className={css.scroll}>
        {feed.isLoading ? (
          <ListSkeleton count={3} low />
        ) : feed.error ? (
          <ErrorState message={errorText(feed.error)} onRetry={() => void feed.refetch()} />
        ) : groups.length === 0 ? (
          <Empty icon="bell" title={t('notifications.list.empty')} />
        ) : (
          groups.map((g) => (
            <section key={g.id} className={css.group} aria-label={t(`notifications.list.${g.id}`)}>
              <h3 className={css.groupTitle}>{t(`notifications.list.${g.id}`)}</h3>
              {g.items.map((n) => (
                <NotificationCard key={n.id} item={n} />
              ))}
            </section>
          ))
        )}
        {feed.hasMore && <LoadMore step={FEED_STEP} busy={feed.loadingMore} onClick={feed.loadMore} />}
      </div>
    </div>
  );
}

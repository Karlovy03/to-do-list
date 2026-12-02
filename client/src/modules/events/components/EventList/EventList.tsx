import type { AppEvent } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { GroupHeader } from '@/shared/ui';
import { groupEvents } from '../../lib/grouping';
import { EventCard } from '../EventCard/EventCard';
import css from './EventList.module.css';

const TONE = { today: 'today', tomorrow: 'upcoming', week: 'upcoming', later: 'upcoming', past: 'done' } as const;

interface Props {
  events: AppEvent[];
  /** звідки відкривається картка: /events або /events/archive */
  base: string;
  selectedId?: string;
  compact?: boolean;
  /** картки сіткою на всю ширину (комп'ютер, Fold) — Figma 95 */
  grid?: boolean;
  now: Date;
}

/** Групи: сьогодні → завтра → цього тижня → пізніше; в «Архіві» — минулі */
export function EventList({ events, base, selectedId, compact, grid, now }: Props) {
  return (
    <div className={grid ? `${css.list} ${css.grid}` : css.list}>
      {groupEvents(events, now).map((g) => (
        <section key={g.id} className={css.group} aria-label={t(`events.groups.${g.id}`)}>
          <GroupHeader tone={TONE[g.id]} title={t(`events.groups.${g.id}`)} count={g.events.length} />
          <div className={css.cards}>
            {g.events.map((e) => (
              <EventCard key={e.id} event={e} to={`${base}/e/${e.id}`} selected={e.id === selectedId} compact={compact} now={now} keepScroll={grid} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

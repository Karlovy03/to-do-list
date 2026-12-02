import type { AppEvent } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { formatTime } from '@/shared/lib/time';
import { Avatars, GroupHeader, ListRow, ListTable, RowLink, TimeChip, type TableColumn } from '@/shared/ui';
import { durationLabel, eventChip, phaseOf } from '../../lib/eventTime';
import { groupEvents } from '../../lib/grouping';
import css from './EventTable.module.css';

const TONE = { today: 'today', tomorrow: 'upcoming', week: 'upcoming', later: 'upcoming', past: 'done' } as const;

const columns = (): TableColumn[] => [
  { label: t('events.table.start'), width: '7rem' },
  { label: t('events.table.duration'), width: '8rem', wide: true },
  { label: t('events.table.event') },
  { label: t('events.table.state'), width: '14rem', wide: true },
  { label: t('events.table.people'), width: '9rem', wide: true },
];

interface Props {
  events: AppEvent[];
  base: string;
  selectedId?: string;
  keepScroll?: boolean;
  now: Date;
}

/** Ті самі групи, що й у картках, але щільно: один захід — один рядок (Figma 96, порції по 50) */
export function EventTable({ events, base, selectedId, keepScroll, now }: Props) {
  const cols = columns();
  return (
    <div className={css.list}>
      {groupEvents(events, now).map((g) => (
        <section key={g.id} className={css.group} aria-label={t(`events.groups.${g.id}`)}>
          <GroupHeader tone={TONE[g.id]} title={t(`events.groups.${g.id}`)} count={g.events.length} />
          <ListTable label={t(`events.groups.${g.id}`)} columns={cols}>
            {g.events.map((e) => (
              <EventRow key={e.id} event={e} to={`${base}/e/${e.id}`} selected={e.id === selectedId} keepScroll={keepScroll} now={now} />
            ))}
          </ListTable>
        </section>
      ))}
    </div>
  );
}

function EventRow({ event, to, selected, keepScroll, now }: { event: AppEvent; to: string; selected: boolean; keepScroll?: boolean; now: Date }) {
  const phase = phaseOf(event, now);
  const chip = eventChip(event, now);
  return (
    <ListRow selected={selected} muted={phase === 'past' || phase === 'cancelled'}>
      <td className={css.time}>{formatTime(event.startsAt)}</td>
      <td data-wide>{durationLabel(event.durationMin)}</td>
      <td className={phase === 'cancelled' ? css.cancelled : undefined}>
        <RowLink to={to} selected={selected} keepScroll={keepScroll}>
          {event.title}
        </RowLink>
        <div data-phone>
          <TimeChip tone={chip.tone} time={chip.time} rest={chip.rest} />
        </div>
      </td>
      <td data-wide>
        <TimeChip tone={chip.tone} time={chip.time} rest={chip.rest} />
      </td>
      <td data-wide>
        <Avatars people={[event.organizer, ...event.participants]} />
      </td>
    </ListRow>
  );
}

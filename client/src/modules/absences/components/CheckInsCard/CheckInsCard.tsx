import { useRef, useState } from 'react';
import type { Me, Person } from '@/shared/api/types';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { formatTime } from '@/shared/lib/time';
import { Avatar, Button, Popover, Sheet, Tag } from '@/shared/ui';
import type { CheckIn } from '../../api/checkins.api';
import type { CheckInGroups } from '../../lib/checkins';
import { CheckInFix } from '../CheckInFix/CheckInFix';
import { OtherSheet } from '../OtherSheet/OtherSheet';
import css from './CheckInsCard.module.css';

const POPOVER_WIDTH = 360;

/** «Відмітки» в «В строю» (Figma 71): хто запізнюється і хто не відмітився — з «Виправити» */
export function CheckInsCard({ me, groups, day }: { me: Me; groups: CheckInGroups; day: string }) {
  const wc = useWindowClass();
  const compact = wc === 'xs';
  const anchor = useRef<HTMLElement | null>(null);
  const [fix, setFix] = useState<{ person: Person; checkIn: CheckIn | null } | null>(null);
  const [absent, setAbsent] = useState<Person | null>(null);
  const close = () => setFix(null);

  const row = (person: Person, checkIn: CheckIn | null) => (
    <div key={person.id} className={wc === 'lg' ? css.row : `${css.row} ${css.stack}`}>
      <Avatar person={person} large={!compact} />
      <span className={css.text}>
        <span className={css.name}>{compact ? shortName(person.fullName) : person.fullName}</span>
        {!compact && <small className={css.position}>{person.position}</small>}
        {checkIn?.note && <small className={css.note}>«{checkIn.note}»</small>}
        {checkIn?.correctedBy && <small className={css.position}>{t('absences.checkin.corrected_by', { name: checkIn.correctedBy })}</small>}
      </span>
      {checkIn && (
        <span className={css.tag}>
          <Tag tone="late">{checkIn.at ? t('absences.checkin.late_at', { time: formatTime(checkIn.at) }) : t('absences.checkin.status_LATE')}</Tag>
        </span>
      )}
      <Button size="s" className={css.fix} onClick={(e) => { anchor.current = e.currentTarget; setFix({ person, checkIn }); }}>
        {t('absences.checkin.fix')}
      </Button>
    </div>
  );

  const panel = fix && (
    <CheckInFix person={fix.person} day={day} checkIn={fix.checkIn} withTitle={wc === 'md' || wc === 'lg'} onClose={close}
      onAbsent={() => { setAbsent(fix.person); close(); }} />
  );

  return (
    <div className={css.card}>
      <div className={css.tags}>
        <Tag tone="done">{t('absences.checkin.sum_at_work', { n: groups.atWork.length })}</Tag>
        <Tag tone="late">{t('absences.checkin.sum_late', { n: groups.late.length })}</Tag>
        <Tag tone="neutral">{t('absences.checkin.sum_missing', { n: groups.missing.length })}</Tag>
      </div>
      {groups.late.length > 0 && <h3 className={css.group}>{t('absences.checkin.group_late')}</h3>}
      {groups.late.map((x) => row(x.person, x.checkIn))}
      {groups.missing.length > 0 && <h3 className={css.group}>{t('absences.checkin.group_missing')}</h3>}
      {groups.missing.map((p) => row(p, null))}
      {groups.late.length + groups.missing.length === 0 && <p className={css.empty}>{t('absences.checkin.all_marked')}</p>}

      {fix &&
        (wc === 'md' || wc === 'lg' ? (
          <Popover anchor={anchor} onClose={close} width={POPOVER_WIDTH}>{panel}</Popover>
        ) : (
          <Sheet title={t('absences.checkin.fix_title')} onClose={close}>{panel}</Sheet>
        ))}
      {absent && <OtherSheet me={me} personId={absent.id} onClose={() => setAbsent(null)} />}
    </div>
  );
}

import { useState } from 'react';
import type { Me } from '@/shared/api/types';
import { dayTitle } from '@/shared/lib/days';
import { t } from '@/shared/lib/texts';
import { Button, Field, Icon, Input, Tag } from '@/shared/ui';
import { useMarkCheckIn, useMyCheckIn } from '../../hooks/useCheckIns';
import { MAX_NOTE } from '../../lib/checkins';
import { OtherSheet } from '../OtherSheet/OtherSheet';
import css from './TodayCard.module.css';

/** Картка «Сьогодні» на головній (Figma 67–68, ADR-0031): лише в робочий день, з підрозділом і без відсутності */
export function TodayCard({ me }: { me: Me }) {
  const mine = useMyCheckIn();
  const mark = useMarkCheckIn();
  const [mode, setMode] = useState<'pick' | 'late' | null>(null);
  const [note, setNote] = useState('');
  const [other, setOther] = useState(false);
  const data = mine.data;
  if (!data || (!data.required && !data.checkIn) || data.absent) return null;

  const done = data.checkIn && mode === null;
  const send = (status: 'AT_WORK' | 'LATE') =>
    mark.mutate({ status, note: status === 'LATE' ? note.trim() : '' }, { onSuccess: () => { setMode(null); setNote(''); } });

  return (
    <section className={css.card} aria-label={t('absences.checkin.title')}>
      <div className={css.head}>
        <div className={css.text}>
          <span className={css.eyebrow}>{dayTitle(data.day)}</span>
          <h2 className={css.title}>{t(done ? 'absences.checkin.done' : mode === 'late' ? 'absences.checkin.late_title' : 'absences.checkin.question')}</h2>
          {!done && <p className={css.sub}>{t(mode === 'late' ? 'absences.checkin.late_sub' : 'absences.checkin.sub')}</p>}
        </div>
        {done && data.checkIn && (
          <Tag tone={data.checkIn.status === 'LATE' ? 'late' : 'done'}>{t(`absences.checkin.status_${data.checkIn.status}`)}</Tag>
        )}
      </div>

      {done ? (
        <button type="button" className={css.link} onClick={() => setMode('pick')}>
          <Icon name="edit" size={16} />
          {t('absences.checkin.change')}
        </button>
      ) : mode === 'late' ? (
        <>
          <Field label={t('absences.checkin.reason')}>
            <Input value={note} maxLength={MAX_NOTE} autoFocus onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className={css.buttons}>
            <Button variant="primary" size="l" disabled={mark.isPending} onClick={() => send('LATE')}>{t('absences.checkin.submit')}</Button>
            <Button size="l" onClick={() => setMode(data.checkIn ? 'pick' : null)}>{t('absences.checkin.back')}</Button>
          </div>
        </>
      ) : (
        <>
          <div className={css.buttons}>
            <Button variant="primary" size="l" disabled={mark.isPending} onClick={() => send('AT_WORK')}>{t('absences.checkin.status_AT_WORK_me')}</Button>
            <Button size="l" icon="clock" onClick={() => setMode('late')}>{t('absences.checkin.status_LATE')}</Button>
          </div>
          <button type="button" className={css.other} onClick={() => setOther(true)}>
            <span>{t('absences.checkin.other')}</span>
            <Icon name="chevron" size={16} />
          </button>
        </>
      )}
      {other && <OtherSheet me={me} onClose={() => setOther(false)} />}
    </section>
  );
}

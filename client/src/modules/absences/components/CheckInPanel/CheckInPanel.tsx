import { useState } from 'react';
import { t } from '@/shared/lib/texts';
import { Button, Field, Icon, IconButton, Input } from '@/shared/ui';
import type { CheckInStatus } from '../../api/checkins.api';
import { MAX_NOTE } from '../../lib/checkins';
import css from './CheckInPanel.module.css';

interface Props {
  /** відкрита з чипа: можна закрити, не змінюючи */
  editing: boolean;
  /** стискається й «влітає» в чип (кадри В) */
  leaving: boolean;
  busy: boolean;
  onMark: (status: CheckInStatus, note: string) => void;
  onOther: () => void;
  onClose: () => void;
  onLeft: () => void;
}

/**
 * Плаваюча відмітка «Де ви сьогодні?» (Figma 92, кадри В, ADR-0031): висить поверх інтерфейсу й нічого не зсуває.
 * На комп'ютері — капсула вгорі праворуч, на телефоні — над нижньою навігацією.
 */
export function CheckInPanel({ editing, leaving, busy, onMark, onOther, onClose, onLeft }: Props) {
  const [late, setLate] = useState(false);
  const [note, setNote] = useState('');
  return (
    <section
      className={leaving ? `${css.panel} ${css.leave}` : css.panel}
      aria-label={t('absences.checkin.title')}
      onAnimationEnd={(e) => e.target === e.currentTarget && leaving && onLeft()}
    >
      <div className={css.text}>
        <h2 className={css.title}>{t(late ? 'absences.checkin.late_title' : 'absences.checkin.question')}</h2>
        <p className={css.sub}>{t(late ? 'absences.checkin.late_sub' : 'absences.checkin.sub_short')}</p>
      </div>
      {late ? (
        <form
          className={css.late}
          onSubmit={(e) => {
            e.preventDefault();
            onMark('LATE', note.trim());
          }}
        >
          <Field label={t('absences.checkin.reason')}>
            <Input value={note} maxLength={MAX_NOTE} autoFocus onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className={css.buttons}>
            <Button variant="primary" type="submit" disabled={busy}>
              {t('absences.checkin.submit')}
            </Button>
            <Button onClick={() => setLate(false)}>{t('absences.checkin.back')}</Button>
          </div>
        </form>
      ) : (
        <>
          <div className={css.buttons}>
            <Button variant="primary" disabled={busy} onClick={() => onMark('AT_WORK', '')}>
              {t('absences.checkin.status_AT_WORK_me')}
            </Button>
            <Button icon="clock" onClick={() => setLate(true)}>
              {t('absences.checkin.status_LATE')}
            </Button>
          </div>
          <button type="button" className={css.other} onClick={onOther}>
            <span>{t('absences.checkin.other_short')}</span>
            <Icon name="chevron" size={16} />
          </button>
        </>
      )}
      {editing && <IconButton icon="x" label={t('absences.checkin.close')} onClick={onClose} />}
    </section>
  );
}

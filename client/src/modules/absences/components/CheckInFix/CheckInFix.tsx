import { useState } from 'react';
import type { Person } from '@/shared/api/types';
import { dayTitle } from '@/shared/lib/days';
import { t } from '@/shared/lib/texts';
import { Button, Field, Input } from '@/shared/ui';
import type { CheckIn, CheckInStatus } from '../../api/checkins.api';
import { useCorrectCheckIn } from '../../hooks/useCheckIns';
import { MAX_NOTE } from '../../lib/checkins';
import css from './CheckInFix.module.css';

type Choice = CheckInStatus | 'ABSENT';
const CHOICES: Choice[] = ['AT_WORK', 'LATE', 'ABSENT'];

interface Props {
  person: Person;
  day: string;
  checkIn: CheckIn | null;
  /** у спливному вікні — із заголовком; в аркуші заголовок дає аркуш */
  withTitle: boolean;
  onAbsent: () => void;
  onClose: () => void;
}

/** «Виправити відмітку» (Figma 71): керівник за вертикаллю, директор чи адміністратор; правка — у «Журнал дій» */
export function CheckInFix({ person, day, checkIn, withTitle, onAbsent, onClose }: Props) {
  const correct = useCorrectCheckIn();
  const [choice, setChoice] = useState<Choice>(checkIn?.status ?? 'AT_WORK');
  const [note, setNote] = useState(checkIn?.note ?? '');
  const save = () => {
    if (choice === 'ABSENT') return onAbsent();
    correct.mutate({ userId: person.id, day, status: choice, note: choice === 'LATE' ? note.trim() : '' }, { onSuccess: onClose });
  };
  return (
    <div className={withTitle ? css.box : `${css.box} ${css.bare}`}>
      {withTitle && <h2 className={css.title}>{t('absences.checkin.fix_title')}</h2>}
      <p className={css.who}>{t('absences.checkin.fix_who', { name: person.fullName, day: dayTitle(day) })}</p>
      <div className={css.options} role="radiogroup" aria-label={t('absences.checkin.fix_title')}>
        {CHOICES.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={choice === c} className={choice === c ? `${css.option} ${css.on}` : css.option} onClick={() => setChoice(c)}>
            <span className={css.radio} aria-hidden="true" />
            {t(`absences.checkin.fix_${c}`)}
          </button>
        ))}
      </div>
      {choice === 'LATE' && (
        <Field label={t('absences.checkin.reason')}>
          <Input value={note} maxLength={MAX_NOTE} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
      <p className={css.hint}>{t('absences.checkin.fix_hint')}</p>
      <div className={css.buttons}>
        <Button variant="primary" size="l" disabled={correct.isPending} onClick={save}>
          {t(choice === 'ABSENT' ? 'absences.checkin.fix_next' : 'absences.checkin.fix_save')}
        </Button>
        <Button size="l" onClick={onClose}>{t('absences.checkin.fix_cancel')}</Button>
      </div>
    </div>
  );
}

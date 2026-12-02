import { useState } from 'react';
import type { AbsenceKind, Me } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { Icon, Sheet } from '@/shared/ui';
import { KINDS } from '../../lib/absence';
import { NewAbsenceForm } from '../AbsenceForm/NewAbsenceForm';
import css from './OtherSheet.module.css';

/** «Інше» з картки «Сьогодні» (Figma 68): вид відсутності → звичайна форма, з сьогоднішнього дня; можна кілька днів */
export function OtherSheet({ me, personId, onClose }: { me: Me; personId?: string; onClose: () => void }) {
  const [kind, setKind] = useState<AbsenceKind | null>(null);
  if (kind)
    return (
      <Sheet title={t(`absences.kind.${kind}`)} onClose={onClose}>
        <NewAbsenceForm me={me} preset={{ kind, personId }} onCreated={onClose} />
      </Sheet>
    );
  return (
    <Sheet title={t(personId ? 'absences.checkin.other_person_title' : 'absences.checkin.other_title')} onClose={onClose}>
      <p className={css.hint}>{t('absences.checkin.other_hint')}</p>
      <div className={css.list}>
        {KINDS.map((k) => (
          <button key={k} type="button" className={css.row} onClick={() => setKind(k)}>
            <span>{t(`absences.kind.${k}`)}</span>
            <Icon name="chevron" size={16} />
          </button>
        ))}
      </div>
    </Sheet>
  );
}

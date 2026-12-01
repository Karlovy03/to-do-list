import type { Absence } from '@/shared/api/types';
import { absenceLabel } from '../../lib/absence';
import css from './AbsenceBadge.module.css';

// догляд за дитиною — різновид відпустки, «інші» — разом із сімейними, як у довідці (ADR-0026)
const TONE = {
  VACATION: css.vacation,
  CHILD_CARE: css.vacation,
  SICK_LEAVE: css.sick,
  FAMILY: css.family,
  OTHER: css.family,
  BUSINESS_TRIP: css.trip,
  MOBILIZED: css.mobilized,
} as const;

/** Позначка відсутності (Figma «Відсутність / Позначка»): вид і коли; тон — за видом */
export function AbsenceBadge({ absence, today, short }: { absence: Absence; today: string; short?: boolean }) {
  return (
    <span className={`${css.badge} ${TONE[absence.kind]}`}>
      <span className={css.dot} aria-hidden="true" />
      {absenceLabel(absence, today, short)}
    </span>
  );
}

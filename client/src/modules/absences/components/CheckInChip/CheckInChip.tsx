import { t } from '@/shared/lib/texts';
import { Icon, Tag } from '@/shared/ui';
import type { CheckInStatus } from '../../api/checkins.api';
import css from './CheckInChip.module.css';

/** Чип «На роботі ✎» у шапці (Figma 92–99): лишається до кінця дня, натиск відкриває ту саму відмітку */
export function CheckInChip({ status, onEdit }: { status: CheckInStatus; onEdit: () => void }) {
  const label = t(`absences.checkin.status_${status}`);
  return (
    <button type="button" className={css.chip} aria-label={`${label}. ${t('absences.checkin.change')}`} data-tip={t('absences.checkin.change')} onClick={onEdit}>
      <Tag tone={status === 'LATE' ? 'late' : 'done'}>{label}</Tag>
      <Icon name="edit" size={16} />
    </button>
  );
}

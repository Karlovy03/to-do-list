import type { TagTone } from '@/shared/ui';
import { t } from '@/shared/lib/texts';
import { formatDay, formatTime } from '@/shared/lib/time';
import type { BackupKind } from '../api/backups.api';

const NB = ' ';
const MB = 1024 * 1024;

/** «4,3 МБ», «812 КБ» — копії невеликі, тож десята частка мегабайта має значення */
export function size(b: number): string {
  if (b < MB) return `${Math.max(1, Math.round(b / 1024))}${NB}${t('backups.page.kb')}`;
  return `${(b / MB).toFixed(1).replace('.', ',')}${NB}${t('backups.page.mb')}`;
}

/** «Сьогодні, 10:41», «30 листопада, 03:17»; посеред речення — з малої: «копія від сьогодні, 03:17» */
export function when(iso: string, now = new Date(), inline = false): string {
  const day = formatDay(iso, now);
  return `${inline ? day : `${day.charAt(0).toUpperCase()}${day.slice(1)}`}, ${formatTime(iso)}`;
}

export const kindLabel = (k: BackupKind) => t(`backups.kinds.${k}`);

export const KIND_TONE: Record<BackupKind, TagTone> = {
  daily: 'neutral',
  manual: 'info',
  uploaded: 'info',
  'pre-deploy': 'sky',
  'pre-restore': 'sky',
};

import { hasText, t } from '@/shared/lib/texts';
import { dayKey, formatFull, formatLongDate } from '@/shared/lib/time';
import type { AuditArea, AuditChange, AuditEntry, AuditValue } from '../api/audit.api';

const MINUTE_FIELDS = new Set(['controlIntervalMin', 'deadlineOffsetsMin', 'overdueRepeatMin', 'eventReminderMin']);
const MOMENT_FIELDS = new Set(['deadline', 'startsAt', 'endsAt']);
const DAY_FIELDS = new Set(['startDay', 'endDay', 'day', 'workdaysOn', 'workdaysOff']);
const HOUR_FIELDS = new Set(['defaultQuietFrom', 'defaultQuietTo']);

/** Вивантаження довідки має службову ціль — не людину й не файл */
export const ATTENDANCE_TARGET = 'attendance';

export const isPasswordRow = (c: AuditChange) => c.field === 'password';

/** «що зроблено» — безособово; невідома дія (новіша версія сервера) не ламає журнал */
export function actionText(e: AuditEntry): string {
  const key = e.area === 'EXPORTS' && e.targetName === ATTENDANCE_TARGET ? 'audit.actions.EXPORTS_attendance' : `audit.actions.${e.area}_${e.action}`;
  return hasText(key) ? t(key) : t('audit.actions.other');
}

export const actorText = (e: AuditEntry) => e.actorName || t('audit.page.system');
export const targetText = (e: AuditEntry) => (e.area === 'EXPORTS' && e.targetName === ATTENDANCE_TARGET ? '' : e.targetName);

export function fieldText(area: AuditArea, field: string): string {
  const key = `audit.fields.${area}_${field}`;
  return hasText(key) ? t(key) : field;
}

/** «90 хв» → «1 год 30 хв»; цілі дні — «3 дн» */
function minutes(m: number): string {
  if (m % 1440 === 0) return t('shared.time.days', { n: m / 1440 });
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return m % 60 ? `${t('shared.time.hours', { n: h })} ${t('shared.time.min', { n: m % 60 })}` : t('shared.time.hours', { n: h });
  }
  return t('shared.time.min', { n: m });
}

const dotted = (day: string) => day.split('-').reverse().join('.');

function bytes(b: number): string {
  return b < 1024 * 1024
    ? t('audit.values.kb', { n: Math.max(1, Math.round(b / 1024)) })
    : t('audit.values.mb', {
        n: (b / 1024 / 1024).toFixed(1).replace('.', ','),
      });
}

function enumText(area: AuditArea, field: string, v: string): string {
  if (field === 'role') return t(`admin.roles.${v}`);
  if (field === 'priority') return t(`tasks.priority.${v}`);
  if (field === 'status' && area === 'ABSENCES') return t(`absences.checkin.status_${v}`);
  if (field === 'status') return area === 'EVENTS' ? t(`audit.values.event_${v}`) : t(`tasks.status.${v}`);
  if (field === 'kind') return t(`absences.kind.${v}`);
  if (field === 'mobileVisibility') return t(`audit.values.vis_${v}`);
  if (field === 'format' || (area === 'TEMPLATES' && field === 'ext')) return hasText(`audit.values.format_${v}`) ? t(`audit.values.format_${v}`) : v;
  if (field === 'mode') return t(`audit.values.mode_${v}`);
  return v;
}

function boolText(area: AuditArea, field: string, v: boolean): string {
  if (field === 'isActive')
    return area === 'DIRECTORY' ? t(v ? 'audit.values.listed' : 'audit.values.hidden') : t(v ? 'audit.values.active' : 'audit.values.inactive');
  if (field === 'avatar') return t(v ? 'audit.values.photo_yes' : 'audit.values.photo_no');
  return t(v ? 'audit.values.bool_yes' : 'audit.values.bool_no');
}

/** Значення поля так, як його читає людина: роль — «Керівник», термін — за Києвом, хвилини — «2 год» */
export function valueText(area: AuditArea, field: string, v: AuditValue): string {
  if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) return t('audit.values.empty');
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'number' && MINUTE_FIELDS.has(field) ? minutes(x) : DAY_FIELDS.has(field) ? dotted(String(x)) : String(x))).join(', ');
  if (typeof v === 'boolean') return boolText(area, field, v);
  if (typeof v === 'number') {
    if (MINUTE_FIELDS.has(field)) return minutes(v);
    if (HOUR_FIELDS.has(field)) return t('audit.values.hour', { h: String(v).padStart(2, '0') });
    if (field === 'progress') return t('audit.values.percent', { n: v });
    if (field === 'size') return bytes(v);
    return String(v);
  }
  if (MOMENT_FIELDS.has(field)) return formatFull(v);
  if (DAY_FIELDS.has(field)) return dotted(v);
  return enumText(area, field, v);
}

/** Записи по київських днях, від новіших; заголовок — «Сьогодні · середа, 2 грудня» */
export function groupByDay(items: AuditEntry[], now = new Date()) {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 864e5));
  const groups: { key: string; title: string; items: AuditEntry[] }[] = [];
  for (const e of items) {
    const key = dayKey(new Date(e.at));
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      const date = formatLongDate(new Date(e.at));
      const label = key === today ? t('audit.page.today') : key === yesterday ? t('audit.page.yesterday') : '';
      g = {
        key,
        title: label ? t('audit.page.day', { label, date }) : date,
        items: [],
      };
      groups.push(g);
    }
    g.items.push(e);
  }
  return groups;
}

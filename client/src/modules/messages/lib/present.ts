import { pluralForm } from '@/shared/lib/plural';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { dayKey, formatDate, formatDay, formatTime } from '@/shared/lib/time';
import type { Conversation, Member, MessageRow } from '../api/messages.api';

/** Співрозмовник у розмові двох (його може вже не бути серед активних — тоді перший з інших) */
export const peerOf = (c: Conversation, meId: string): Member | undefined => c.members.find((m) => m.id !== meId);

/** «Шевченко Оксана» для розмови двох, назва — для групи */
export function titleOf(c: Conversation, meId: string) {
  if (c.kind === 'GROUP') return c.title;
  const peer = peerOf(c, meId);
  return peer ? peer.fullName.split(/\s+/).slice(0, 2).join(' ') : t('messages.chat.someone');
}

export const unreadLabel = (n: number) => t(`messages.panel.unread_${pluralForm(n)}`, { n });

const weekday = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', weekday: 'short' });

/** Час у списку: сьогодні — «14:32», учора — «вчора», цього тижня — «пн», давніше — «3 грудня» (Figma 100) */
export function listStamp(iso: string, now = new Date()) {
  const d = new Date(iso);
  if (dayKey(d) === dayKey(now)) return formatTime(d);
  if (dayKey(d) === dayKey(new Date(now.getTime() - 864e5))) return formatDay(d, now);
  if (now.getTime() - d.getTime() < 6 * 864e5) return weekday.format(d).replace('.', '');
  return formatDate(d);
}

/** Підпис дня над повідомленнями: «Сьогодні», «Вчора», «3 грудня» */
export function dayLabel(iso: string, now = new Date()) {
  const k = dayKey(new Date(iso));
  if (k === dayKey(now)) return t('messages.chat.today');
  if (k === dayKey(new Date(now.getTime() - 864e5))) return t('messages.chat.yesterday');
  return formatDate(iso);
}

/** Службовий рядок: «Ви додали Савчук Р.», «Бондар А. вийшов з групи» */
export function systemLine(m: MessageRow, meId: string, nameOf: (id: string) => string) {
  const mine = m.senderId === meId;
  const name = shortName(nameOf(m.senderId));
  const target = m.targetId ? shortName(nameOf(m.targetId)) : '';
  const key = { CREATED: 'created', MEMBER_ADDED: 'added', MEMBER_REMOVED: 'removed', MEMBER_LEFT: 'left', RENAMED: 'renamed', TEXT: '' }[m.kind];
  return t(`messages.chat.${key}${mine ? '_you' : ''}`, { name, target });
}

/** «прочитано» під своїм у розмові двох; «прочитали 5 з 6» у групі (Figma 102, 102б) */
export function readMark(c: Conversation, m: MessageRow, meId: string) {
  const others = c.members.filter((x) => x.id !== meId);
  const read = others.filter((x) => x.readAt >= m.createdAt).length;
  if (c.kind === 'DIRECT') return read ? t('messages.chat.read') : '';
  return read ? t('messages.chat.read_by', { n: read, total: others.length }) : '';
}

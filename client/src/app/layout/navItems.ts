import type { IconName } from '@/shared/ui';
import type { Role } from '@/shared/api/types';

export interface NavItem {
  to: string;
  label: string; // ключ тексту
  icon: IconName;
  /** для кого показувати */
  roles?: Role[];
  /** лічильник непрочитаних сповіщень */
  unread?: boolean;
  /** які ще адреси підсвічують пункт (вкладки й картки розділу) */
  match?: RegExp;
  /** група в бічній панелі (Figma 60): підпис групи — app.nav.group_<група>; system — під лінією, без підпису */
  group?: NavGroup;
}

export type NavGroup = 'work' | 'people' | 'docs' | 'system';

/** Телефон і рейка (Figma «v3/Навігація»): п'ять розділів; «Контроль» — вкладка в «Завданнях», «Ще» — налаштування */
export const PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'app.nav.tasks', icon: 'list', match: /^\/(t\/|control|authored|all|archive)/ },
  { to: '/events', label: 'app.nav.events', icon: 'event' },
  { to: '/calendar', label: 'app.nav.calendar', icon: 'calendar' },
  { to: '/notifications', label: 'app.nav.notifications', icon: 'bell', unread: true },
  // розділи з «Ще → Розділи» теж підсвічують «Ще» (Figma 42)
  { to: '/settings', label: 'app.nav.more', icon: 'settings', match: /^\/(templates|strength|report|contacts)(\/|$)/ },
];

/** Бічна панель комп'ютера (Figma 60): усі розділи, згруповані — «Робота», «Люди», «Документи», під лінією — налаштування */
export const SIDEBAR_NAV: NavItem[] = [
  { to: '/', label: 'app.nav.tasks', icon: 'list', match: /^\/(t\/|authored|all|archive)/, group: 'work' },
  { to: '/events', label: 'app.nav.events', icon: 'event', group: 'work' },
  { to: '/calendar', label: 'app.nav.calendar', icon: 'calendar', group: 'work' },
  { to: '/control', label: 'app.nav.control', icon: 'shield', group: 'work' },
  { to: '/notifications', label: 'app.nav.notifications', icon: 'bell', unread: true, group: 'work' },
  { to: '/strength', label: 'app.nav.strength', icon: 'users', roles: ['ADMIN', 'DIRECTOR', 'MANAGER'], group: 'people' },
  { to: '/contacts', label: 'app.nav.contacts', icon: 'contacts', group: 'people' },
  { to: '/report', label: 'app.nav.report', icon: 'printer', roles: ['ADMIN', 'DIRECTOR', 'MANAGER'], group: 'docs' },
  { to: '/templates', label: 'app.nav.templates', icon: 'doc', group: 'docs' },
  { to: '/settings', label: 'app.nav.settings', icon: 'settings', group: 'system' },
  { to: '/admin', label: 'app.nav.admin', icon: 'admin', roles: ['ADMIN'], group: 'system' },
];

/** Пункти, поділені на групи в порядку меню; порожня для цієї ролі група не показується */
export function grouped(items: NavItem[]): { group: NavGroup; items: NavItem[] }[] {
  const out: { group: NavGroup; items: NavItem[] }[] = [];
  for (const item of items) {
    const group = item.group ?? 'work';
    const last = out[out.length - 1];
    if (last?.group === group) last.items.push(item);
    else out.push({ group, items: [item] });
  }
  return out;
}

export const visible = (items: NavItem[], role: Role) => items.filter((i) => !i.roles || i.roles.includes(role));

/** Активний пункт: сама адреса розділу (для «/» — лише точна) або адреси, що до нього належать */
export function isCurrent(item: NavItem, pathname: string) {
  if (item.match?.test(pathname)) return true;
  return item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

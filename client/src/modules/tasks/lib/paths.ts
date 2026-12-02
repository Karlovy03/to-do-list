import type { Scope } from '../api/tasks.api';

export const SCOPE_PATH: Record<Scope, string> = { mine: '', controlled: '/control', authored: '/authored', all: '/all' };

/** Адреса розділу: робочий список чи його «Архів» (виконані й скасовані) */
export const scopePath = (scope: Scope, archive = false) => (archive ? '/archive' : '') + SCOPE_PATH[scope] || '/';

/** Порції «Показати ще» (рішення 02.12): картки на комп'ютері по 20, на телефоні по 15 */
export const pageSize = (phone: boolean) => (phone ? 15 : 20);

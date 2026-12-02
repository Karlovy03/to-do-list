import type { Scope } from '../api/tasks.api';

export const SCOPE_PATH: Record<Scope, string> = { mine: '', controlled: '/control', authored: '/authored', all: '/all' };

/** Адреса розділу: робочий список чи його «Архів» (виконані й скасовані) */
export const scopePath = (scope: Scope, archive = false) => (archive ? '/archive' : '') + SCOPE_PATH[scope] || '/';


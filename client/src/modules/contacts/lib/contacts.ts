import type { Unit } from '@/shared/api/types';
import { flattenTree } from '@/shared/lib/units';
import type { Contact } from '../api/contacts.api';

export interface ContactGroupData {
  /** null — люди без підрозділу */
  unitId: string | null;
  name: string;
  people: Contact[];
}

const fold = (s: string) => s.toLocaleLowerCase('uk');
const digits = (s: string) => s.replace(/\D/g, '');

/** Пошук за ПІБ, посадою, поштою і телефонами; номер шукається й без пробілів і дефісів */
export function matches(c: Contact, query: string): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  const text = fold([c.fullName, c.position, c.email].join('\n'));
  if (q.split(/\s+/).every((w) => text.includes(w))) return true;
  const d = digits(q);
  return d.length >= 2 && [c.workPhone, c.mobilePhone ?? ''].some((p) => digits(p).includes(d));
}

/** Групи за підрозділами в порядку дерева (Figma 58, 60); усередині — за абеткою; без підрозділу — наприкінці */
export function groupByUnit(people: Contact[], units: Unit[], noUnitName: string): ContactGroupData[] {
  const byUnit = new Map<string | null, Contact[]>();
  for (const p of people) {
    const key = p.unitId && units.some((u) => u.id === p.unitId) ? p.unitId : null;
    byUnit.set(key, [...(byUnit.get(key) ?? []), p]);
  }
  const sort = (list: Contact[]) => [...list].sort((a, b) => a.fullName.localeCompare(b.fullName, 'uk'));
  const out: ContactGroupData[] = [];
  for (const u of flattenTree(units)) {
    const list = byUnit.get(u.id);
    if (list) out.push({ unitId: u.id, name: u.name, people: sort(list) });
  }
  const loose = byUnit.get(null);
  if (loose) out.push({ unitId: null, name: noUnitName, people: sort(loose) });
  return out;
}

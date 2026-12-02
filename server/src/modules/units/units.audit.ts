import type { Unit, User } from '@prisma/client';
import { created, diff, type AuditInput, type AuditValue } from '../audit';

/** Поля підрозділу в журналі дій (ADR-0028); підпорядкування — назвою на момент дії */
export const UNIT_FIELDS = ['name', 'parent', 'staffCount'] as const;

type Names = Map<string, string>;
const snapshot = (u: Pick<Unit, 'name' | 'parentId' | 'staffCount'>, names: Names): Record<string, AuditValue> => ({
  name: u.name,
  parent: u.parentId ? (names.get(u.parentId) ?? null) : null,
  staffCount: u.staffCount,
});
const actor = (a: User) => ({ id: a.id, fullName: a.fullName });

export const unitCreatedEntry = (by: User, u: Unit, names: Names): AuditInput => ({
  actor: actor(by), area: 'UNITS', action: 'create', target: { id: u.id, name: u.name }, changes: created(snapshot(u, names), UNIT_FIELDS),
});

export function unitUpdatedEntry(by: User, before: Unit, input: Partial<Record<string, unknown>>, after: Unit, names: Names): AuditInput | null {
  const a = snapshot(after, names);
  const asked = { name: 'name' in input ? a.name : undefined, parent: 'parentId' in input ? a.parent : undefined, staffCount: 'staffCount' in input ? a.staffCount : undefined };
  const changes = diff(snapshot(before, names), asked, UNIT_FIELDS);
  return changes.length ? { actor: actor(by), area: 'UNITS', action: 'update', target: { id: after.id, name: after.name }, changes } : null;
}

/** Видалення: лише «було» */
export const unitDeletedEntry = (by: User, u: Unit, names: Names): AuditInput => {
  const s = snapshot(u, names);
  return {
    actor: actor(by), area: 'UNITS', action: 'delete', target: { id: u.id, name: u.name },
    changes: UNIT_FIELDS.filter((f) => s[f] !== null).map((field) => ({ field, from: s[field], to: null })),
  };
};

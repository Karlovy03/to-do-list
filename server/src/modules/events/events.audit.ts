import type { Db } from '../../core/prisma';
import { auditRepository, created, diff, removed, type AuditAction, type AuditValue } from '../audit';
import type { EventFull } from './events.repository';

/** Захід у журналі дій (ADR-0029): час — ISO, клієнт показує за Києвом; учасники — іменами на момент дії */
const FIELDS = ['title', 'description', 'startsAt', 'endsAt', 'participants', 'status'] as const;
const DESCRIPTION_MAX = 500;

const snapshot = (e: EventFull): Record<(typeof FIELDS)[number], AuditValue> => ({
  title: e.title,
  description: e.description.length > DESCRIPTION_MAX ? `${e.description.slice(0, DESCRIPTION_MAX)}…` : e.description,
  startsAt: e.startsAt.toISOString(),
  endsAt: e.endsAt.toISOString(),
  participants: e.participants.map((p) => p.user.fullName),
  status: e.status,
});
const target = (e: EventFull) => ({ id: e.id, name: e.title });
type Actor = { id: string; fullName: string };

export const eventAudit = {
  created: (actor: Actor, e: EventFull, db?: Db) =>
    auditRepository.add({ actor, area: 'EVENTS', action: 'create', target: target(e), changes: created(snapshot(e), FIELDS.filter((f) => f !== 'status')) }, db),

  async changed(actor: Actor, action: AuditAction, before: EventFull, after: EventFull, db?: Db) {
    const changes = diff(snapshot(before), snapshot(after), FIELDS);
    if (changes.length || action !== 'update') await auditRepository.add({ actor, area: 'EVENTS', action, target: target(after), changes }, db);
  },

  removed: (actor: Actor, e: EventFull, db?: Db) =>
    auditRepository.add({ actor, area: 'EVENTS', action: 'delete', target: target(e), changes: removed(snapshot(e), ['title', 'startsAt', 'status']) }, db),
};

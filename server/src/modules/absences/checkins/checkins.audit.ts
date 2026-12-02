import type { Db } from '../../../core/prisma';
import { auditRepository, diff, type AuditValue } from '../../audit';
import type { Workdays } from './workdays';

type Actor = { id: string; fullName: string };
type Mark = { status: string; note: string } | null;

/** Правка відмітки керівником (ADR-0031): ціль — людина; день і «було → стало» */
export const checkInAudit = {
  async corrected(actor: Actor, person: { id: string; fullName: string }, day: string, before: Mark, after: Mark, db: Db) {
    const snap = (m: Mark): Record<'status' | 'note', AuditValue> => ({ status: m?.status ?? null, note: m?.note || null });
    const changes = diff(snap(before), snap(after), ['status', 'note'] as const);
    if (!changes.length) return;
    await auditRepository.add({ actor, area: 'ABSENCES', action: 'checkin', target: { id: person.id, name: person.fullName }, changes: [{ field: 'day', from: null, to: day }, ...changes] }, db);
  },

  /** Винятки робочих днів — налаштування для всіх */
  async workdays(actor: Actor, before: Workdays, after: Workdays, db: Db) {
    const changes = diff({ workdaysOn: before.on, workdaysOff: before.off }, { workdaysOn: after.on, workdaysOff: after.off }, ['workdaysOn', 'workdaysOff'] as const);
    if (changes.length) await auditRepository.add({ actor, area: 'SETTINGS', action: 'workdays', changes }, db);
  },
};

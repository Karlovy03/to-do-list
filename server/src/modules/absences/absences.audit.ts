import type { Db } from '../../core/prisma';
import { dayKey } from '../../core/time';
import { auditRepository, created, diff, removed, type AuditAction, type AuditValue } from '../audit';
import type { AbsenceFull } from './absences.repository';

/** Відсутність у журналі дій (ADR-0028): ціль — людина, якої вона стосується; дні — київські, «РРРР-ММ-ДД» */
const FIELDS = ['kind', 'startDay', 'endDay'] as const;
const snapshot = (a: AbsenceFull): Record<(typeof FIELDS)[number], AuditValue> => ({ kind: a.kind, startDay: dayKey(a.startDay), endDay: dayKey(a.endDay) });
const target = (a: AbsenceFull) => ({ id: a.userId, name: a.user.fullName });
type Actor = { id: string; fullName: string };

export const absenceAudit = {
  created: (actor: Actor, a: AbsenceFull, db?: Db) =>
    auditRepository.add({ actor, area: 'ABSENCES', action: 'create', target: target(a), changes: created(snapshot(a), FIELDS) }, db),
  async changed(actor: Actor, action: AuditAction, before: AbsenceFull, after: AbsenceFull, db?: Db) {
    const changes = diff(snapshot(before), snapshot(after), FIELDS);
    if (changes.length) await auditRepository.add({ actor, area: 'ABSENCES', action, target: target(after), changes }, db);
  },
  removed: (actor: Actor, a: AbsenceFull, db?: Db) =>
    auditRepository.add({ actor, area: 'ABSENCES', action: 'delete', target: target(a), changes: removed(snapshot(a), FIELDS) }, db),

  /** Довідка про вихід на роботу: файл .xlsx або друк/PDF у браузері */
  exported: (actor: Actor, format: 'xlsx' | 'print', report: { unit: string; from: string; to: string; mode: string }) =>
    auditRepository.add({
      actor,
      area: 'EXPORTS',
      action: 'download',
      target: { id: '', name: 'attendance' },
      changes: [
        { field: 'format', from: null, to: format },
        { field: 'unit', from: null, to: report.unit },
        { field: 'startDay', from: null, to: report.from },
        { field: 'endDay', from: null, to: report.to },
        { field: 'mode', from: null, to: report.mode },
      ],
    }),
};

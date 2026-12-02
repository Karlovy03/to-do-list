import type { Db } from '../../core/prisma';
import { auditRepository, created, diff, removed, type AuditAction, type AuditChange, type AuditValue } from '../audit';
import type { TaskFull } from './task.repository';

/**
 * Завдання в журналі дій (ADR-0028). Журнал ходу виконання в картці завдання лишається своїм —
 * тут лише «хто що змінив» для адміністратора; він переживає й видалення завдання.
 * Коментарі й нотатки сюди не потрапляють — лише відсоток готовності.
 */
export const TASK_FIELDS = ['title', 'description', 'priority', 'deadline', 'assignees', 'status', 'progress', 'controller', 'controlBasis'] as const;
type Field = (typeof TASK_FIELDS)[number];

/** Довгий опис обрізаємо: журнал — про факт зміни, а не копія документа */
const DESCRIPTION_MAX = 500;
const clip = (s: string) => (s.length > DESCRIPTION_MAX ? `${s.slice(0, DESCRIPTION_MAX)}…` : s);

export const controllerName = (t: TaskFull) => (t.isControlled ? (t.controllerUser?.fullName ?? t.controller?.fullName ?? t.controllerText ?? '') : null);

export function taskSnapshot(t: TaskFull): Record<Field, AuditValue> {
  return {
    title: t.title,
    description: clip(t.description),
    priority: t.priority,
    deadline: t.deadline.toISOString(),
    assignees: t.assignees.map((a) => a.user.fullName),
    status: t.status,
    progress: t.progress,
    controller: controllerName(t),
    controlBasis: t.isControlled ? (t.controlBasis ?? '') : null,
  };
}

const target = (t: Pick<TaskFull, 'id' | 'number' | 'title'>) => ({ id: t.id, name: `№${t.number} ${t.title}` });
type Actor = { id: string; fullName: string } | null;

export const taskAudit = {
  created: (actor: Actor, t: TaskFull, db: Db) =>
    auditRepository.add({ actor, area: 'TASKS', action: 'create', target: target(t), changes: created(taskSnapshot(t), TASK_FIELDS.filter((f) => f !== 'status' && f !== 'progress')) }, db),

  /** Порівнює стан до і після; нічого не змінилося — запису немає */
  async changed(actor: Actor, action: AuditAction, before: TaskFull, after: TaskFull, db: Db) {
    const changes: AuditChange[] = diff(taskSnapshot(before), taskSnapshot(after), TASK_FIELDS);
    if (!changes.length && action === 'update') return;
    await auditRepository.add({ actor, area: 'TASKS', action, target: target(after), changes }, db);
  },

  removed: (actor: Actor, t: TaskFull, db?: Db) =>
    auditRepository.add({ actor, area: 'TASKS', action: 'delete', target: target(t), changes: removed(taskSnapshot(t), ['title', 'status', 'deadline', 'assignees', 'controller']) }, db),
};

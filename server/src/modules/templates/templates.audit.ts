import type { Db } from '../../core/prisma';
import { auditRepository, created, diff, removed, type AuditValue } from '../audit';

/** Шаблон у журналі дій (ADR-0029): опис і файл (вид і розмір у байтах); вміст файлу — ні */
const FIELDS = ['name', 'description', 'ext', 'size'] as const;
type TemplateLike = { id: string; name: string; description: string | null; ext: string; size: number };
const snapshot = (t: TemplateLike): Record<(typeof FIELDS)[number], AuditValue> => ({ name: t.name, description: t.description, ext: t.ext, size: t.size });
const target = (t: TemplateLike) => ({ id: t.id, name: t.name });
type Actor = { id: string; fullName: string };

export const templateAudit = {
  created: (actor: Actor, t: TemplateLike, db?: Db) =>
    auditRepository.add({ actor, area: 'TEMPLATES', action: 'create', target: target(t), changes: created(snapshot(t), FIELDS) }, db),
  async changed(actor: Actor, before: TemplateLike, after: TemplateLike, db?: Db) {
    const changes = diff(snapshot(before), snapshot(after), FIELDS);
    if (changes.length) await auditRepository.add({ actor, area: 'TEMPLATES', action: 'update', target: target(after), changes }, db);
  },
  removed: (actor: Actor, t: TemplateLike, db?: Db) =>
    auditRepository.add({ actor, area: 'TEMPLATES', action: 'delete', target: target(t), changes: removed(snapshot(t), FIELDS) }, db),
  /** Хто скачав або відкрив файл шаблону */
  downloaded: (actor: Actor, t: { id: string; name: string; ext: string }) =>
    auditRepository.add({ actor, area: 'EXPORTS', action: 'download', target: { id: t.id, name: t.name }, changes: [{ field: 'format', from: null, to: t.ext }] }),
};

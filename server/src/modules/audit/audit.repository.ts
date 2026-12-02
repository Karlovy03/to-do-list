import type { AuditArea, Prisma } from '@prisma/client';
import { prisma, type Db } from '../../core/prisma';
import type { AuditAction, AuditChange } from './audit.diff';

export const AUDIT_PAGE = 50;

export interface AuditInput {
  /** null — дія системи; зайві поля (ціла особа) не потрапляють у запис */
  actor: { id: string; fullName: string } | null;
  area: AuditArea;
  action: AuditAction;
  target?: { id: string; name: string };
  changes: AuditChange[];
}

export const auditRepository = {
  /** Пишемо в тій самій транзакції, що й зміну: або обидва, або нічого */
  add: (e: AuditInput, db: Db = prisma) =>
    db.auditEntry.create({
      data: {
        actorId: e.actor?.id ?? null,
        actorName: e.actor?.fullName ?? '',
        area: e.area,
        action: e.action,
        targetId: e.target?.id ?? null,
        targetName: e.target?.name ?? '',
        changes: e.changes as unknown as Prisma.InputJsonValue,
      },
    }),

  /** Від новіших до старіших; q — частина прізвища того, хто зробив, або того, кого змінено */
  list: (f: { area?: AuditArea; q?: string; offset: number }) =>
    prisma.auditEntry.findMany({
      where: {
        ...(f.area ? { area: f.area } : {}),
        ...(f.q
          ? { OR: [{ actorName: { contains: f.q, mode: 'insensitive' } }, { targetName: { contains: f.q, mode: 'insensitive' } }] }
          : {}),
      },
      orderBy: [{ at: 'desc' }, { id: 'desc' }],
      skip: f.offset,
      take: AUDIT_PAGE + 1,
    }),
};

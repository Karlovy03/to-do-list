import type { User } from '@prisma/client';
import type { z } from 'zod';
import { badRequest, conflict, notFound } from '../../core/http-error';
import { transaction } from '../../core/prisma';
import { auditRepository } from '../audit';
import { unitCreatedEntry, unitDeletedEntry, unitUpdatedEntry } from './units.audit';
import { invalidateUnitTree } from './units.cache';
import { unitsRepository } from './units.repository';
import type { createUnitSchema, updateUnitSchema } from './units.schemas';
import { wouldCycle } from './units.tree';

async function checkParent(parentId: string | null | undefined) {
  if (parentId && !(await unitsRepository.findById(parentId))) throw badRequest('unit_parent_not_found');
}

const namesOf = (rows: { id: string; name: string }[]) => new Map(rows.map((u) => [u.id, u.name]));

/** Структура підрозділів (ADR-0012): змінює лише адміністратор; кожна зміна — в журнал дій (ADR-0029) */
export const unitsService = {
  async list() {
    const rows = await unitsRepository.list();
    return rows.map(({ _count, ...u }) => ({ ...u, users: _count.users, children: _count.children }));
  },
  async create(actor: User, input: z.infer<typeof createUnitSchema>) {
    await checkParent(input.parentId);
    const unit = await transaction(async (db) => {
      const u = await unitsRepository.create(input, db);
      await auditRepository.add(unitCreatedEntry(actor, u, namesOf(await unitsRepository.all(db))), db);
      return u;
    });
    invalidateUnitTree();
    return unit;
  },
  async update(actor: User, id: string, input: z.infer<typeof updateUnitSchema>) {
    const before = await unitsRepository.findById(id);
    if (!before) throw notFound();
    if (input.parentId) await checkParent(input.parentId);
    // дерево — з бази, не з кешу: кеш іншого процесу може бути застарілим
    const unit = await unitsRepository.withTreeLock(async (db) => {
      const all = await unitsRepository.all(db);
      if (input.parentId && wouldCycle(id, input.parentId, all)) throw badRequest('unit_cycle');
      const u = await unitsRepository.update(id, input, db);
      const entry = unitUpdatedEntry(actor, before, input, u, namesOf(all));
      if (entry) await auditRepository.add(entry, db);
      return u;
    });
    invalidateUnitTree();
    return unit;
  },
  async remove(actor: User, id: string) {
    const unit = await unitsRepository.findById(id);
    if (!unit) throw notFound();
    if (unit._count.users > 0 || unit._count.children > 0) throw conflict('unit_not_empty');
    await transaction(async (db) => {
      const names = namesOf(await unitsRepository.all(db));
      await unitsRepository.remove(id, db);
      await auditRepository.add(unitDeletedEntry(actor, unit, names), db);
    });
    invalidateUnitTree();
  },
};

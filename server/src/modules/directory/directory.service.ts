import type { User } from '@prisma/client';
import type { z } from 'zod';
import { notFound } from '../../core/http-error';
import { transaction } from '../../core/prisma';
import { actionFor, auditRepository, created, diff } from '../audit';
import { directoryRepository } from './directory.repository';
import type { createPersonSchema, updatePersonSchema } from './directory.schemas';

/** Поля особи довідника в журналі дій (ADR-0029) */
const FIELDS = ['fullName', 'position', 'organization', 'isActive'] as const;
const by = (a: User) => ({ id: a.id, fullName: a.fullName });

/** Довідник осіб, які ставлять контроль, але не працюють у системі; кожна зміна — в журнал дій */
export const directoryService = {
  list: (includeInactive: boolean) => directoryRepository.list(includeInactive),
  create: (actor: User, input: z.infer<typeof createPersonSchema>) =>
    transaction(async (db) => {
      const p = await directoryRepository.create(input, db);
      await auditRepository.add({ actor: by(actor), area: 'DIRECTORY', action: 'create', target: { id: p.id, name: p.fullName }, changes: created(p, FIELDS) }, db);
      return p;
    }),
  async update(actor: User, id: string, input: z.infer<typeof updatePersonSchema>) {
    const before = await directoryRepository.findById(id);
    if (!before) throw notFound();
    const changes = diff(before, input, FIELDS);
    return transaction(async (db) => {
      const p = await directoryRepository.update(id, input, db);
      if (changes.length) await auditRepository.add({ actor: by(actor), area: 'DIRECTORY', action: actionFor(changes), target: { id: p.id, name: p.fullName }, changes }, db);
      return p;
    });
  },
};

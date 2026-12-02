import type { Prisma } from '@prisma/client';
import { prisma, type Db } from '../../core/prisma';

export const directoryRepository = {
  list: (includeInactive: boolean) =>
    prisma.controller.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
    }),
  findById: (id: string) => prisma.controller.findUnique({ where: { id } }),
  findActive: (id: string) => prisma.controller.findFirst({ where: { id, isActive: true } }),
  create: (data: Prisma.ControllerCreateInput, db: Db = prisma) => db.controller.create({ data }),
  update: (id: string, data: Prisma.ControllerUpdateInput, db: Db = prisma) => db.controller.update({ where: { id }, data }),
};

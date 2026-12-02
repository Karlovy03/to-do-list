import type { Prisma } from '@prisma/client';
import { prisma, type Db } from '../../core/prisma';

export const usersRepository = {
  findById: (id: string) => prisma.user.findUnique({ where: { id } }),
  findByLogin: (login: string) => prisma.user.findUnique({ where: { login } }),
  count: () => prisma.user.count(),

  list: (includeInactive: boolean) =>
    prisma.user.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
    }),

  findActiveByUnits: (unitIds: string[]) =>
    prisma.user.findMany({ where: { unitId: { in: unitIds }, isActive: true }, orderBy: { fullName: 'asc' } }),
  /** Усі, хто в стройовій: активні й мають підрозділ (ADR-0031) */
  findActiveWithUnit: () => prisma.user.findMany({ where: { isActive: true, unitId: { not: null } }, select: { id: true } }),
  findActiveAdmins: () => prisma.user.findMany({ where: { isActive: true, role: 'ADMIN' }, select: { id: true } }),
  findActiveByIds: (ids: string[]) => prisma.user.findMany({ where: { id: { in: ids }, isActive: true } }),
  countActiveByIds: (ids: string[]) => prisma.user.count({ where: { id: { in: ids }, isActive: true } }),

  getAvatar: (userId: string) => prisma.avatar.findUnique({ where: { userId } }),

  /** Фото і його версія в User змінюються разом */
  setAvatar: (userId: string, data: Buffer) =>
    prisma.$transaction(async (tx) => {
      const bytes = new Uint8Array(data);
      await tx.avatar.upsert({ where: { userId }, create: { userId, data: bytes }, update: { data: bytes } });
      return tx.user.update({ where: { id: userId }, data: { avatarAt: new Date() } });
    }),

  /** db — транзакція, що вже відкрита (разом із записом у журнал); без неї — власна */
  removeAvatar: (userId: string, db?: Prisma.TransactionClient) => {
    const run = async (tx: Prisma.TransactionClient) => {
      await tx.avatar.deleteMany({ where: { userId } });
      return tx.user.update({ where: { id: userId }, data: { avatarAt: null } });
    };
    return db ? run(db) : prisma.$transaction(run);
  },

  create: (data: Prisma.UserCreateInput, db: Db = prisma) => db.user.create({ data }),
  update: (id: string, data: Prisma.UserUpdateInput, db: Db = prisma) => db.user.update({ where: { id }, data }),
};

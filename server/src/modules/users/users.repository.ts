import type { Prisma } from '@prisma/client';
import { prisma } from '../../core/prisma';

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

  removeAvatar: (userId: string) =>
    prisma.$transaction(async (tx) => {
      await tx.avatar.deleteMany({ where: { userId } });
      return tx.user.update({ where: { id: userId }, data: { avatarAt: null } });
    }),

  create: (data: Prisma.UserCreateInput) => prisma.user.create({ data }),
  update: (id: string, data: Prisma.UserUpdateInput) => prisma.user.update({ where: { id }, data }),
};

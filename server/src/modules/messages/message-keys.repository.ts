import type { DeviceLinkStatus, Prisma } from '@prisma/client';
import { prisma, type Db } from '../../core/prisma';

/** Запит на підключення пристрою живе 10 хвилин (ADR-0036) */
export const LINK_TTL_MS = 10 * 60_000;

/** Ключі людей, їхні пристрої й підключення нових пристроїв */
export const messageKeysRepository = {
  find: (userId: string) => prisma.messageKey.findUnique({ where: { userId } }),

  /** Відкриті ключі лише активних людей — неактивним не загортаємо */
  findMany: (userIds: string[]) =>
    prisma.messageKey.findMany({ where: { userId: { in: userIds }, user: { isActive: true } }, select: { userId: true, publicKey: true, keyVersion: true } }),

  create: (userId: string, publicKey: string, backup: Prisma.InputJsonValue, db: Db = prisma) =>
    db.messageKey.create({ data: { userId, publicKey, backup, backupAt: new Date() } }),

  /** «Почати з чистого аркуша»: новий ключ і нова версія; стара копія лишається в previous — для старого коду */
  replace: (userId: string, publicKey: string, backup: Prisma.InputJsonValue, previous: Prisma.InputJsonValue, db: Db = prisma) =>
    db.messageKey.update({ where: { userId }, data: { publicKey, backup, previous, backupAt: new Date(), keyVersion: { increment: 1 } } }),

  setBackup: (userId: string, backup: Prisma.InputJsonValue) => prisma.messageKey.update({ where: { userId }, data: { backup, backupAt: new Date() } }),

  devices: (userId: string) => prisma.messageDevice.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
  addDevice: (userId: string, label: string, db: Db = prisma) => db.messageDevice.create({ data: { userId, label } }),
  removeDevice: (userId: string, id: string) => prisma.messageDevice.deleteMany({ where: { userId, id } }),
  removeAllDevices: (userId: string, db: Db = prisma) => db.messageDevice.deleteMany({ where: { userId } }),
  /** Пристрій відкрив повідомлення; false — його відключили */
  touchDevice: async (userId: string, id: string) => (await prisma.messageDevice.updateMany({ where: { userId, id }, data: { lastSeenAt: new Date() } })).count > 0,

  createLink: (userId: string, label: string, commit: string) => prisma.deviceLink.create({ data: { userId, label, commit } }),
  findLink: (userId: string, id: string, now = new Date()) =>
    prisma.deviceLink.findFirst({ where: { id, userId, createdAt: { gt: new Date(now.getTime() - LINK_TTL_MS) } } }),
  /** Незавершені запити людини — їх показує вже підключений пристрій */
  openLinks: (userId: string, now = new Date()) =>
    prisma.deviceLink.findMany({
      where: { userId, status: { in: ['WAITING', 'OFFERED', 'REVEALED'] }, createdAt: { gt: new Date(now.getTime() - LINK_TTL_MS) } },
      orderBy: { createdAt: 'desc' },
    }),
  /** Крок лише з очікуваного стану: два пристрої не перехоплять один запит */
  advanceLink: async (id: string, from: DeviceLinkStatus, data: Prisma.DeviceLinkUpdateManyMutationInput) =>
    (await prisma.deviceLink.updateMany({ where: { id, status: from }, data })).count > 0,
  /** Загальний перемикач push про повідомлення — поле людини (ADR-0036) */
  setNotify: (userId: string, notifyMessages: boolean) => prisma.user.update({ where: { id: userId }, data: { notifyMessages } }),
  sweepLinks: (now = new Date()) => prisma.deviceLink.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - LINK_TTL_MS) } } }),
};

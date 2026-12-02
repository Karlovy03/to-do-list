import type { Prisma } from '@prisma/client';
import { prisma, type Db } from '../../core/prisma';

export const settingsRepository = {
  get: (key: string) => prisma.setting.findUnique({ where: { key } }),
  put: (key: string, value: Prisma.InputJsonValue, db: Db = prisma) =>
    db.setting.upsert({ where: { key }, create: { key, value }, update: { value } }),
};

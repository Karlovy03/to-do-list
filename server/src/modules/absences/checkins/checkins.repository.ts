import type { CheckInStatus, Prisma } from '@prisma/client';
import { prisma, type Db } from '../../../core/prisma';
import { dayDate } from '../../../core/time';
import { settingsRepository } from '../../settings';

export const checkInInclude = { user: true, setBy: true } satisfies Prisma.CheckInInclude;
export type CheckInFull = Prisma.CheckInGetPayload<{ include: typeof checkInInclude }>;

const WORKDAYS_KEY = 'workdays';
/** Коли вже нагадали й коли надіслали зведення адміністратору — день «РРРР-ММ-ДД» (ADR-0031) */
const SENT_KEY = 'checkin_sent';

export const checkInsRepository = {
  find: (userId: string, day: string) => prisma.checkIn.findUnique({ where: { userId_day: { userId, day: dayDate(day) } }, include: checkInInclude }),

  /** Відмітки цих людей за дні [from, to] */
  inRange: (from: string, to: string, userIds: string[]) =>
    prisma.checkIn.findMany({ where: { userId: { in: userIds }, day: { gte: dayDate(from), lte: dayDate(to) } }, include: checkInInclude }),

  /** Хто з людей уже відмітився цього дня */
  markedOn: async (userIds: string[], day: string): Promise<Set<string>> => {
    if (!userIds.length) return new Set();
    const rows = await prisma.checkIn.findMany({ where: { userId: { in: userIds }, day: dayDate(day) }, select: { userId: true } });
    return new Set(rows.map((r) => r.userId));
  },

  save: (userId: string, day: string, data: { status: CheckInStatus; note: string; setById: string; at: Date }, db: Db = prisma) =>
    db.checkIn.upsert({
      where: { userId_day: { userId, day: dayDate(day) } },
      create: { userId, day: dayDate(day), ...data },
      update: data,
      include: checkInInclude,
    }),

  remove: (userId: string, day: string, db: Db = prisma) => db.checkIn.deleteMany({ where: { userId, day: dayDate(day) } }),

  workdays: async () => (await settingsRepository.get(WORKDAYS_KEY))?.value,
  saveWorkdays: (value: Prisma.InputJsonValue, db: Db = prisma) => settingsRepository.put(WORKDAYS_KEY, value, db),

  sent: async () => (await settingsRepository.get(SENT_KEY))?.value,
  markSent: (value: { reminded: string; summarized: string }) => settingsRepository.put(SENT_KEY, value),
};

import type { MessageKind, Prisma } from '@prisma/client';
import { prisma, type Db } from '../../core/prisma';
import type { WrapInput } from './messages.schemas';

const userBrief = { select: { id: true, fullName: true, position: true, avatarAt: true, isActive: true } } as const;
export const conversationInclude = { members: { include: { user: userBrief }, orderBy: { joinedAt: 'asc' } } } satisfies Prisma.ConversationInclude;
export type ConversationFull = Prisma.ConversationGetPayload<{ include: typeof conversationInclude }>;

const wrapRow = (conversationId: string, epoch: number) => (w: WrapInput) => ({ conversationId, epoch, userId: w.userId, keyVersion: w.keyVersion, ephPub: w.ephPub, iv: w.iv, ct: w.ct });

/** Розмови, ключі епох і шифр повідомлень (ADR-0036) */
export const messagesRepository = {
  /** Розмови, де людина зараз учасник */
  listFor: (userId: string) =>
    prisma.conversation.findMany({
      where: { members: { some: { userId, leftAt: null } } },
      include: conversationInclude,
      orderBy: { lastMessageAt: 'desc' },
      take: 200,
    }),

  find: (id: string) => prisma.conversation.findUnique({ where: { id }, include: conversationInclude }),
  findDirect: (key: string) => prisma.conversation.findUnique({ where: { directKey: key }, include: conversationInclude }),

  /** Непрочитані: чужі повідомлення після останнього прочитання, у доступних епохах */
  unread: (conversationId: string, userId: string, since: Date, fromEpoch: number) =>
    prisma.message.count({ where: { conversationId, senderId: { not: userId }, kind: 'TEXT', createdAt: { gt: since }, epoch: { gte: fromEpoch } } }),

  lastText: (conversationId: string, fromEpoch: number) =>
    prisma.message.findFirst({ where: { conversationId, kind: 'TEXT', epoch: { gte: fromEpoch } }, orderBy: { createdAt: 'desc' } }),

  create: (data: { kind: 'DIRECT' | 'GROUP'; title: string; directKey: string | null; createdById: string; memberIds: string[]; wraps: WrapInput[] }, db: Db) =>
    db.conversation.create({
      data: {
        kind: data.kind,
        title: data.title,
        directKey: data.directKey,
        createdById: data.createdById,
        members: { create: data.memberIds.map((userId) => ({ userId })) },
        keys: { create: data.wraps.map(({ userId, keyVersion, ephPub, iv, ct }) => ({ epoch: 1, userId, keyVersion, ephPub, iv, ct })) },
        messages: { create: [{ senderId: data.createdById, kind: 'CREATED', epoch: 1 }] },
      },
      include: conversationInclude,
    }),

  /** Ключі епох для людини, починаючи з її першої доступної */
  keysFor: (conversationId: string, userId: string, fromEpoch: number) =>
    prisma.conversationKey.findMany({ where: { conversationId, userId, epoch: { gte: fromEpoch } }, orderBy: { epoch: 'asc' } }),

  /** Для кого ключ поточної епохи вже загорнуто (і якою версією ключа людини) */
  wrappedFor: async (conversationId: string, epoch: number) =>
    new Map((await prisma.conversationKey.findMany({ where: { conversationId, epoch }, select: { userId: true, keyVersion: true } })).map((k) => [k.userId, k.keyVersion])),

  addWraps: (conversationId: string, epoch: number, wraps: WrapInput[], db: Db = prisma) =>
    db.conversationKey.createMany({ data: wraps.map(wrapRow(conversationId, epoch)), skipDuplicates: true }),

  /** Нова епоха — лише з очікуваної: дві одночасні ротації не розійдуться */
  advanceEpoch: async (conversationId: string, from: number, db: Db) =>
    (await db.conversation.updateMany({ where: { id: conversationId, epoch: from }, data: { epoch: from + 1, needsRotation: false } })).count > 0,

  page: (conversationId: string, fromEpoch: number, before: Date | undefined, limit: number) =>
    prisma.message.findMany({
      where: { conversationId, epoch: { gte: fromEpoch }, ...(before ? { createdAt: { lt: before } } : {}) },
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    }),

  addMessage: async (data: { conversationId: string; senderId: string; kind: MessageKind; epoch: number; iv?: string; body?: string; targetId?: string }, db: Db = prisma) => {
    const msg = await db.message.create({ data });
    await db.conversation.update({ where: { id: data.conversationId }, data: { lastMessageAt: msg.createdAt } });
    return msg;
  },

  addMember: (conversationId: string, userId: string, joinedEpoch: number, db: Db) =>
    db.conversationMember.upsert({
      where: { conversationId_userId: { conversationId, userId } },
      create: { conversationId, userId, joinedEpoch },
      update: { joinedEpoch, leftAt: null, joinedAt: new Date(), lastReadAt: new Date(), pushPending: false },
    }),

  /** Склад зменшився — наступний, хто пише, створює нову епоху без того, хто пішов */
  removeMember: async (conversationId: string, userId: string, db: Db) => {
    await db.conversationMember.update({ where: { conversationId_userId: { conversationId, userId } }, data: { leftAt: new Date(), pushPending: false } });
    await db.conversation.update({ where: { id: conversationId }, data: { needsRotation: true } });
  },

  rename: (id: string, title: string, db: Db) => db.conversation.update({ where: { id }, data: { title } }),

  setMemberState: (conversationId: string, userId: string, data: { muted?: boolean; lastReadAt?: Date; pushPending?: boolean }) =>
    prisma.conversationMember.update({ where: { conversationId_userId: { conversationId, userId } }, data }),

  /** Ключ людини змінився — у всіх її розмовах потрібна нова епоха */
  requireRotationFor: (userId: string, db: Db) =>
    db.conversation.updateMany({ where: { members: { some: { userId, leftAt: null } } }, data: { needsRotation: true } }),

  markPending: (conversationId: string, userIds: string[]) =>
    userIds.length ? prisma.conversationMember.updateMany({ where: { conversationId, userId: { in: userIds } }, data: { pushPending: true } }) : null,

  /** Відкладені push про повідомлення разом із тим, що треба для рішення */
  pending: () =>
    prisma.conversationMember.findMany({
      where: { pushPending: true },
      include: { user: true, conversation: { select: { id: true, lastMessageAt: true } } },
      take: 500,
    }),
  clearPending: (pairs: { conversationId: string; userId: string }[]) =>
    pairs.length ? prisma.$transaction(pairs.map((p) => prisma.conversationMember.update({ where: { conversationId_userId: p }, data: { pushPending: false } }))) : null,
};

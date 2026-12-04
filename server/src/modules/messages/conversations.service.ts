import type { User } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound } from '../../core/http-error';
import { transaction } from '../../core/prisma';
import { announce } from '../live';
import { usersRepository } from '../users';
import { messageKeysRepository as keys } from './message-keys.repository';
import { messagesRepository as convs, type ConversationFull } from './messages.repository';
import { activeMembers, canManageGroup, canRemoveMember, directKey, memberOf, wrapsCover } from './messages.policy';
import { MAX_GROUP_MEMBERS, type AddMemberInput, type CreateInput, type MemberStateInput } from './messages.schemas';
import { serializeConversation, serializeKey } from './messages.serializer';

/** Розмова для учасника; решті — 404, адміністраторові теж (ADR-0036) */
export async function loadFor(user: User, id: string) {
  const c = await convs.find(id);
  const me = c && memberOf(c, user.id);
  if (!c || !me) throw notFound();
  return { c, me };
}

/** Сигнал усім, хто зараз у розмові, і тим, кого щойно прибрали */
export const announceTo = (c: ConversationFull, extra: string[] = []) => {
  const ids = new Set([...activeMembers(c).map((m) => m.userId), ...extra]);
  announce({ t: 'message', id: c.id }, (v) => ids.has(v.id));
};

/** Відкриті ключі тих, кому належить ключ епохи: активні учасники з ключем (+ ще хтось, кого додають) */
async function expectedWraps(userIds: string[]) {
  return new Map((await keys.findMany(userIds)).map((k) => [k.userId, k.keyVersion]));
}

async function summary(c: ConversationFull, user: User) {
  const me = memberOf(c, user.id);
  const from = me?.joinedEpoch ?? c.epoch;
  const [unread, last] = await Promise.all([convs.unread(c.id, user.id, me?.lastReadAt ?? c.createdAt, from), convs.lastText(c.id, from)]);
  return serializeConversation(c, user.id, { unread, last });
}

export const conversationsService = {
  async list(user: User) {
    return { conversations: await Promise.all((await convs.listFor(user.id)).map((c) => summary(c, user))) };
  },

  /**
   * Розмова з моїми ключами епох. missing — учасники, яким ключ поточної епохи ще не загорнуто
   * (не мали ключа, коли епоха почалась): будь-який учасник із ключем загортає їм його через fill.
   */
  async get(user: User, id: string) {
    const { c, me } = await loadFor(user, id);
    const [mine, wrapped, expected] = await Promise.all([
      convs.keysFor(c.id, user.id, me.joinedEpoch),
      convs.wrappedFor(c.id, c.epoch),
      keys.findMany(activeMembers(c).map((m) => m.userId)),
    ]);
    const missing = c.needsRotation ? [] : expected.filter((k) => wrapped.get(k.userId) !== k.keyVersion);
    return { conversation: await summary(c, user), keys: mine.map(serializeKey), missing };
  },

  /** 1 людина — розмова двох (одна на пару), 2+ — група з назвою. Ключ першої епохи загорнуто всім, хто має ключ */
  async create(user: User, input: CreateInput) {
    const others = [...new Set(input.memberIds)].filter((id) => id !== user.id);
    if (!others.length) throw badRequest('members');
    if ((await usersRepository.countActiveByIds(others)) !== others.length) throw badRequest('members');
    const isDirect = others.length === 1;
    if (!isDirect && !input.title) throw badRequest('group_title');

    const key = isDirect ? directKey(user.id, others[0]) : null;
    if (key) {
      const existing = await convs.findDirect(key);
      if (existing) return { conversation: await summary(existing, user), created: false };
    }
    const memberIds = [user.id, ...others];
    const expected = await expectedWraps(memberIds);
    if (!expected.has(user.id)) throw conflict('no_key');
    if (!wrapsCover(input.wraps, expected)) throw conflict('wraps_stale');

    const c = await transaction((db) =>
      convs.create({ kind: isDirect ? 'DIRECT' : 'GROUP', title: isDirect ? '' : input.title, directKey: key, createdById: user.id, memberIds, wraps: input.wraps }, db),
    );
    announceTo(c);
    return { conversation: await summary(c, user), created: true };
  },

  async rename(user: User, id: string, title: string) {
    const { c } = await loadFor(user, id);
    if (!canManageGroup(c, user.id)) throw forbidden();
    await transaction(async (db) => {
      await convs.rename(c.id, title, db);
      await convs.addMessage({ conversationId: c.id, senderId: user.id, kind: 'RENAMED', epoch: c.epoch }, db);
    });
    announceTo(c);
  },

  /** Новий учасник отримує нову епоху і читає з неї — попередньої історії йому не видно */
  async addMember(user: User, id: string, input: AddMemberInput) {
    const { c } = await loadFor(user, id);
    if (!canManageGroup(c, user.id)) throw forbidden();
    if (memberOf(c, input.userId)) throw conflict('already_member');
    if (activeMembers(c).length >= MAX_GROUP_MEMBERS) throw badRequest('too_many');
    if (!(await usersRepository.countActiveByIds([input.userId]))) throw badRequest('members');
    if (input.epoch !== c.epoch + 1) throw conflict('epoch_stale');
    const expected = await expectedWraps([...activeMembers(c).map((m) => m.userId), input.userId]);
    if (!wrapsCover(input.wraps, expected)) throw conflict('wraps_stale');

    await transaction(async (db) => {
      if (!(await convs.advanceEpoch(c.id, c.epoch, db))) throw conflict('epoch_stale');
      await convs.addWraps(c.id, input.epoch, input.wraps, db);
      await convs.addMember(c.id, input.userId, input.epoch, db);
      await convs.addMessage({ conversationId: c.id, senderId: user.id, kind: 'MEMBER_ADDED', epoch: input.epoch, targetId: input.userId }, db);
    });
    announceTo(c, [input.userId]);
  },

  /** Вийти самому чи (автор) прибрати іншого; далі першим повідомленням створюється нова епоха без нього */
  async removeMember(user: User, id: string, targetId: string) {
    const { c } = await loadFor(user, id);
    if (!canRemoveMember(c, user.id, targetId)) throw forbidden();
    const kind = targetId === user.id ? 'MEMBER_LEFT' : 'MEMBER_REMOVED';
    await transaction(async (db) => {
      await convs.addMessage({ conversationId: c.id, senderId: user.id, kind, epoch: c.epoch, targetId }, db);
      await convs.removeMember(c.id, targetId, db);
    });
    announceTo(c, [targetId]);
  },

  /** «Без звуку» і «прочитано» — лише свої */
  async setState(user: User, id: string, input: MemberStateInput) {
    const { c } = await loadFor(user, id);
    await convs.setMemberState(c.id, user.id, {
      ...(input.muted !== undefined ? { muted: input.muted } : {}),
      ...(input.read ? { lastReadAt: new Date(), pushPending: false } : {}),
    });
    announce({ t: 'message', id: c.id }, (v) => v.id === user.id);
  },
};

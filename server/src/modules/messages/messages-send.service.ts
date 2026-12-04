import type { User } from '@prisma/client';
import { badRequest, conflict } from '../../core/http-error';
import { transaction } from '../../core/prisma';
import { announce } from '../live';
import { decideMessagePush, sendMessagePush } from '../notifications';
import { messageKeysRepository as keys } from './message-keys.repository';
import { messagesRepository as convs } from './messages.repository';
import { activeMembers, memberOf, wrapsCover } from './messages.policy';
import type { PageQuery, RotateInput, SendInput, WrapInput } from './messages.schemas';
import { serializeKey, serializeMessage } from './messages.serializer';
import { announceTo, loadFor } from './conversations.service';

/** Push учасникам, крім автора і тих, хто вимкнув звук розмови; у тихі години — відкласти */
async function notifyMembers(conversationId: string, ids: string[]) {
  const plan = await decideMessagePush(ids);
  await convs.markPending(conversationId, plan.later);
  await sendMessagePush(conversationId, plan.send);
}

/** Шифр повідомлень: сервер приймає, зберігає й віддає, прочитати не може (ADR-0036) */
export const messagesSendService = {
  /** Сторінка від нових до старих, лише з епох, доступних людині */
  async page(user: User, id: string, q: PageQuery) {
    const { c, me } = await loadFor(user, id);
    const rows = await convs.page(c.id, me.joinedEpoch, q.before ? new Date(q.before) : undefined, q.limit);
    return { messages: rows.slice(0, q.limit).map(serializeMessage), hasMore: rows.length > q.limit };
  },

  /** Лише в поточній епосі: після зміни складу спершу нова епоха, інакше той, хто пішов, прочитав би */
  async send(user: User, id: string, input: SendInput) {
    const { c } = await loadFor(user, id);
    if (c.needsRotation) throw conflict('rotate_required');
    if (input.epoch !== c.epoch) throw conflict('epoch_stale');
    const msg = await convs.addMessage({ conversationId: c.id, senderId: user.id, kind: 'TEXT', epoch: c.epoch, iv: input.iv, body: input.body });
    await convs.setMemberState(c.id, user.id, { lastReadAt: msg.createdAt });
    announceTo(c);
    const targets = c.members.filter((m) => !m.leftAt && !m.muted && m.userId !== user.id).map((m) => m.userId);
    await notifyMembers(c.id, targets).catch((err) => console.error('[messages] push', err));
    return { message: serializeMessage(msg) };
  },

  /** Нова епоха для поточного складу — після виходу, вилучення чи нового ключа когось із учасників */
  async rotate(user: User, id: string, input: RotateInput) {
    const { c } = await loadFor(user, id);
    if (!c.needsRotation || input.epoch !== c.epoch + 1) throw conflict('epoch_stale');
    const expected = new Map((await keys.findMany(activeMembers(c).map((m) => m.userId))).map((k) => [k.userId, k.keyVersion]));
    if (!wrapsCover(input.wraps, expected)) throw conflict('wraps_stale');
    await transaction(async (db) => {
      if (!(await convs.advanceEpoch(c.id, c.epoch, db))) throw conflict('epoch_stale');
      await convs.addWraps(c.id, input.epoch, input.wraps, db);
    });
    announceTo(c);
  },

  /** Догорнути ключ поточної епохи учасникам, які отримали свій ключ пізніше (див. missing) */
  async fill(user: User, id: string, input: { epoch: number; wraps: WrapInput[] }) {
    const { c } = await loadFor(user, id);
    if (c.needsRotation || input.epoch !== c.epoch) throw conflict('epoch_stale');
    const [wrapped, current] = await Promise.all([convs.wrappedFor(c.id, c.epoch), keys.findMany(input.wraps.map((w) => w.userId))]);
    const versions = new Map(current.map((k) => [k.userId, k.keyVersion]));
    const valid = input.wraps.every((w) => memberOf(c, w.userId) && versions.get(w.userId) === w.keyVersion && !wrapped.has(w.userId));
    if (!valid) throw badRequest('wraps');
    await convs.addWraps(c.id, c.epoch, input.wraps);
    const ids = new Set(input.wraps.map((w) => w.userId));
    announce({ t: 'message', id: c.id }, (v) => ids.has(v.id));
  },

  /**
   * Для service worker: хто написав і назва групи, щоб показати їх у push локально, а не передавати через Google/Apple;
   * шифр і ключ — щоб пристрій із увімкненим «показувати текст» розшифрував сам.
   */
  async peek(user: User, id: string) {
    const { c, me } = await loadFor(user, id);
    const last = await convs.lastText(c.id, me.joinedEpoch);
    const sender = last && c.members.find((m) => m.userId === last.senderId);
    const key = last ? (await convs.keysFor(c.id, user.id, last.epoch)).find((k) => k.epoch === last.epoch) : undefined;
    return {
      kind: c.kind,
      title: c.title,
      from: sender?.user.fullName ?? null,
      message: last && last.senderId !== user.id ? serializeMessage(last) : null,
      key: key ? serializeKey(key) : null,
    };
  },
};

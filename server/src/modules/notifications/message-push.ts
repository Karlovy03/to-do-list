import type { User } from '@prisma/client';
import { tx } from '../../core/texts';
import { kyivDay } from '../../core/time';
import { absencesRepository } from '../absences';
import { usersRepository } from '../users';
import { canDisturb } from './notify.service';
import { pushToUser } from './push/dispatcher';
import type { PushPayload } from './push/types';

/**
 * Push про повідомлення (ADR-0036): без імені й тексту — їх через сервери Google/Apple не передаємо (ADR-0005).
 * Шаблони з {name} і {title} заповнює service worker після запиту до нашого сервера; не вийшло — лишається title.
 */
export const messagePushPayload = (conversationId: string): PushPayload => ({
  title: tx('notifications.message.title'),
  body: tx('notifications.message.body'),
  url: `/?chat=${conversationId}`,
  tag: `chat-${conversationId}`,
  actions: { open: tx('notifications.push.action_open') },
  chat: { id: conversationId, from: tx('notifications.message.from'), group: tx('notifications.message.group') },
});

export interface MessagePushPlan {
  /** надіслати зараз */
  send: string[];
  /** тихі години чи вихідні — надіслати, щойно скінчаться */
  later: string[];
  /** не турбувати зовсім: вимкнено, відсутній, неактивний */
  skip: string[];
}

type PushUser = Pick<User, 'id' | 'isActive' | 'notifyMessages' | 'quietFrom' | 'quietTo' | 'muteWeekends' | 'notifyAssigned' | 'notifyControl' | 'notifyDeadline' | 'notifyUpdates' | 'notifyEvents'>;

/** Чиста частина рішення: кому зараз, кому пізніше, кому ніколи */
export function planMessagePush(users: PushUser[], ids: string[], absent: ReadonlySet<string>, now: Date): MessagePushPlan {
  const byId = new Map(users.map((u) => [u.id, u]));
  const plan: MessagePushPlan = { send: [], later: [], skip: [] };
  for (const id of ids) {
    const u = byId.get(id);
    if (!u || !u.isActive || !u.notifyMessages || absent.has(id)) plan.skip.push(id);
    else if (canDisturb(u, now, 'NORMAL', false)) plan.send.push(id);
    else plan.later.push(id);
  }
  return plan;
}

/** Рішення з даними людей і відсутностями; надсилання — окремо, щоб відкладені не губились */
export async function decideMessagePush(ids: string[], now = new Date()): Promise<MessagePushPlan> {
  if (!ids.length) return { send: [], later: [], skip: [] };
  const [users, absent] = await Promise.all([usersRepository.findActiveByIds(ids), absencesRepository.absentOn(ids, kyivDay(now))]);
  return planMessagePush(users, ids, absent, now);
}

/** Збій однієї людини не заважає іншим і не ламає надсилання повідомлення */
export async function sendMessagePush(conversationId: string, ids: string[]) {
  const payload = messagePushPayload(conversationId);
  await Promise.all(ids.map((id) => pushToUser(id, payload).catch((err) => console.error('[push] message', err))));
}

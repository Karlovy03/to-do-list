import { decideMessagePush, sendMessagePush } from '../notifications';
import { messageKeysRepository } from './message-keys.repository';
import { messagesRepository as convs } from './messages.repository';

const TICK_MS = 60_000;

/**
 * Push, відкладені на тихі години: щойно людину знову можна турбувати — одне сповіщення на розмову.
 * Тих, кого турбувати не можна зовсім (вимкнули, відсутні), прибираємо з черги.
 */
export async function flushPendingMessagePush(now = new Date()) {
  const rows = await convs.pending();
  if (!rows.length) return;
  const plan = await decideMessagePush([...new Set(rows.map((r) => r.userId))], now);
  const send = new Set(plan.send);
  const skip = new Set(plan.skip);
  const done = rows.filter((r) => send.has(r.userId) || skip.has(r.userId));
  await convs.clearPending(done.map((r) => ({ conversationId: r.conversationId, userId: r.userId })));
  for (const r of done) if (send.has(r.userId) && !r.muted) await sendMessagePush(r.conversationId, [r.userId]);
}

let timer: NodeJS.Timeout | null = null;

export function startMessagesLoop() {
  if (timer) return;
  timer = setInterval(() => {
    flushPendingMessagePush().catch((err: unknown) => console.error('[messages] pending push', err));
    messageKeysRepository.sweepLinks().catch((err: unknown) => console.error('[messages] sweep links', err));
  }, TICK_MS);
  timer.unref();
}

export function stopMessagesLoop() {
  if (timer) clearInterval(timer);
  timer = null;
}

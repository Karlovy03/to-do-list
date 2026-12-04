import { beforeEach, describe, expect, it, vi } from 'vitest';

const convs = vi.hoisted(() => ({ pending: vi.fn(), clearPending: vi.fn() }));
const notif = vi.hoisted(() => ({ decideMessagePush: vi.fn(), sendMessagePush: vi.fn() }));
vi.mock('./messages.repository', () => ({ messagesRepository: convs }));
vi.mock('./message-keys.repository', () => ({ messageKeysRepository: {} }));
vi.mock('../notifications', () => notif);

const { flushPendingMessagePush } = await import('./messages-pending');

beforeEach(() => vi.clearAllMocks());

describe('відкладені push про повідомлення', () => {
  it('після тихих годин — одне сповіщення на розмову; кого не можна турбувати зовсім — прибрати з черги; решта чекає', async () => {
    convs.pending.mockResolvedValue([
      { conversationId: 'c1', userId: 'day', muted: false },
      { conversationId: 'c2', userId: 'day', muted: true },
      { conversationId: 'c1', userId: 'off', muted: false },
      { conversationId: 'c1', userId: 'night', muted: false },
    ]);
    notif.decideMessagePush.mockResolvedValue({ send: ['day'], later: ['night'], skip: ['off'] });
    await flushPendingMessagePush();
    expect(convs.clearPending).toHaveBeenCalledWith([
      { conversationId: 'c1', userId: 'day' },
      { conversationId: 'c2', userId: 'day' },
      { conversationId: 'c1', userId: 'off' },
    ]);
    expect(notif.sendMessagePush.mock.calls).toEqual([['c1', ['day']]]);
  });
  it('порожня черга — нічого не робить', async () => {
    convs.pending.mockResolvedValue([]);
    await flushPendingMessagePush();
    expect(notif.decideMessagePush).not.toHaveBeenCalled();
  });
});

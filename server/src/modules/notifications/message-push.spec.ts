import { describe, expect, it } from 'vitest';
import { messagePushPayload, planMessagePush } from './message-push';

const user = (id: string, over: Record<string, unknown> = {}) => ({
  id, isActive: true, notifyMessages: true, quietFrom: 20, quietTo: 8, muteWeekends: true,
  notifyAssigned: true, notifyControl: true, notifyDeadline: true, notifyUpdates: true, notifyEvents: true, ...over,
});
// середа 2026-12-02, 11:00 за Києвом (UTC+2)
const DAY = new Date('2026-12-02T09:00:00Z');
// середа 2026-12-02, 23:00 за Києвом
const NIGHT = new Date('2026-12-02T21:00:00Z');

describe('push про нове повідомлення', () => {
  it('удень надсилає одразу', () => {
    expect(planMessagePush([user('a')], ['a'], new Set(), DAY)).toEqual({ send: ['a'], later: [], skip: [] });
  });
  it('у тихі години відкладає, а не губить', () => {
    expect(planMessagePush([user('a')], ['a'], new Set(), NIGHT)).toEqual({ send: [], later: ['a'], skip: [] });
  });
  it('вимкнені сповіщення, відсутність чи вимкнений обліковий запис — нічого', () => {
    const users = [user('off', { notifyMessages: false }), user('away'), user('gone', { isActive: false })];
    expect(planMessagePush(users, ['off', 'away', 'gone', 'unknown'], new Set(['away']), DAY).skip).toEqual(['off', 'away', 'gone', 'unknown']);
  });
  it('у push немає ні імені, ні тексту — лише id розмови й шаблони для пристрою', () => {
    const p = messagePushPayload('c1');
    expect(p.title).toBe('Нове повідомлення');
    expect(p.url).toBe('/?chat=c1');
    expect(p.chat).toEqual({ id: 'c1', from: 'Нове повідомлення від {name}', group: '{title}: повідомлення від {name}' });
  });
});

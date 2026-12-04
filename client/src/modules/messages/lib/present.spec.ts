import { describe, expect, it } from 'vitest';
import type { Conversation, MessageRow } from '../api/messages.api';
import { listStamp, readMark, systemLine, titleOf, unreadLabel } from './present';

const m = (id: string, fullName: string, readAt = '2026-12-03T12:00:00Z') => ({ id, fullName, position: '', avatar: null, isActive: true, readAt });
const conv = (over: Partial<Conversation> = {}) =>
  ({ id: 'c', kind: 'DIRECT', title: '', members: [m('me', 'Коваленко Олег Петрович'), m('sh', 'Шевченко Оксана Іванівна')], ...over }) as Conversation;
const msg = (over: Partial<MessageRow> = {}) => ({ id: 'x', senderId: 'me', kind: 'TEXT', epoch: 1, iv: '', body: '', targetId: null, createdAt: '2026-12-03T12:32:00Z', ...over }) as MessageRow;
const NOW = new Date('2026-12-03T13:00:00Z');

describe('показ розмов', () => {
  it('назва: співрозмовник без по батькові; група — своя назва', () => {
    expect(titleOf(conv(), 'me')).toBe('Шевченко Оксана');
    expect(titleOf(conv({ kind: 'GROUP', title: 'Чергова зміна' }), 'me')).toBe('Чергова зміна');
  });
  it('лічильник і час у списку за Києвом', () => {
    expect(unreadLabel(3)).toBe('3 непрочитані');
    expect(unreadLabel(5)).toBe('5 непрочитаних');
    expect(listStamp('2026-12-03T12:32:00Z', NOW)).toBe('14:32');
    expect(listStamp('2026-12-02T12:32:00Z', NOW)).toBe('вчора');
    expect(listStamp('2026-11-20T12:32:00Z', NOW)).toBe('20 листопада');
  });
  it('службові рядки від себе й від інших', () => {
    const names = (id: string) => ({ me: 'Коваленко Олег', sh: 'Шевченко Оксана', sr: 'Савчук Роман' })[id] ?? '';
    expect(systemLine(msg({ kind: 'MEMBER_ADDED', targetId: 'sr' }), 'me', names)).toBe('Ви додали Савчук Р.');
    expect(systemLine(msg({ kind: 'MEMBER_LEFT', senderId: 'sh', targetId: 'sh' }), 'me', names)).toBe('Шевченко О. вийшов з групи');
  });
  it('«прочитано»: лише коли співрозмовник прочитав після повідомлення', () => {
    expect(readMark(conv(), msg(), 'me')).toBe('');
    const read = conv({ members: [m('me', 'К О'), m('sh', 'Ш О', '2026-12-03T12:40:00Z')] });
    expect(readMark(read, msg(), 'me')).toBe('прочитано');
    const g = conv({ kind: 'GROUP', members: [m('me', 'К'), m('a', 'А', '2026-12-03T12:40:00Z'), m('b', 'Б')] });
    expect(readMark(g, msg(), 'me')).toBe('прочитали 1 з 2');
  });
});

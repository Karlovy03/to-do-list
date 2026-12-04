import { describe, expect, it } from 'vitest';
import { canManageGroup, canRemoveMember, directKey, memberOf, wrapsCover, type ConversationLike } from './messages.policy';

const m = (userId: string, left = false) => ({ userId, leftAt: left ? new Date() : null, joinedEpoch: 1 });
const group: ConversationLike = { kind: 'GROUP', createdById: 'author', members: [m('author'), m('bondar'), m('gone', true)] };
const direct: ConversationLike = { kind: 'DIRECT', createdById: 'a', members: [m('a'), m('b')] };

describe('учасник розмови', () => {
  it('той, хто вийшов, більше не учасник', () => {
    expect(memberOf(group, 'bondar')).not.toBeNull();
    expect(memberOf(group, 'gone')).toBeNull();
  });
  it('адміністратор, якого немає в розмові, не учасник', () => {
    expect(memberOf(group, 'admin')).toBeNull();
  });
});

describe('керування групою', () => {
  it('лише автор, і лише поки він у групі', () => {
    expect(canManageGroup(group, 'author')).toBe(true);
    expect(canManageGroup(group, 'bondar')).toBe(false);
    expect(canManageGroup({ ...group, members: [m('author', true), m('bondar')] }, 'author')).toBe(false);
  });
  it('розмовою двох не керує ніхто', () => {
    expect(canManageGroup(direct, 'a')).toBe(false);
  });
  it('учасник може вийти сам, але не прибрати іншого', () => {
    expect(canRemoveMember(group, 'bondar', 'bondar')).toBe(true);
    expect(canRemoveMember(group, 'bondar', 'author')).toBe(false);
    expect(canRemoveMember(group, 'author', 'bondar')).toBe(true);
  });
  it('сторонній не прибирає нікого; з розмови двох не виходять', () => {
    expect(canRemoveMember(group, 'admin', 'bondar')).toBe(false);
    expect(canRemoveMember(direct, 'a', 'a')).toBe(false);
  });
});

describe('ключ розмови двох', () => {
  it('однаковий, хто б не почав', () => {
    expect(directKey('b', 'a')).toBe(directKey('a', 'b'));
  });
});

describe('нова епоха загорнута для правильних людей', () => {
  const expected = new Map([['a', 1], ['b', 2]]);
  it('рівно для кожного учасника його версії ключа', () => {
    expect(wrapsCover([{ userId: 'a', keyVersion: 1 }, { userId: 'b', keyVersion: 2 }], expected)).toBe(true);
  });
  it('пропущено учасника — відмова', () => {
    expect(wrapsCover([{ userId: 'a', keyVersion: 1 }], expected)).toBe(false);
  });
  it('зайвий сторонній замість учасника — відмова', () => {
    expect(wrapsCover([{ userId: 'a', keyVersion: 1 }, { userId: 'x', keyVersion: 1 }], expected)).toBe(false);
  });
  it('стара версія ключа чи дубль — відмова', () => {
    expect(wrapsCover([{ userId: 'a', keyVersion: 1 }, { userId: 'b', keyVersion: 1 }], expected)).toBe(false);
    expect(wrapsCover([{ userId: 'a', keyVersion: 1 }, { userId: 'a', keyVersion: 1 }], expected)).toBe(false);
  });
});

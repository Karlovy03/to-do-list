import { describe, expect, it } from 'vitest';
import type { PolicyUser } from '../../access';
import { canCorrectCheckIn, canEditWorkdays, canViewCheckIns } from './checkins.policy';

const admin: PolicyUser = { id: 'a', role: 'ADMIN', scope: 'all' };
const director: PolicyUser = { id: 'd', role: 'DIRECTOR', scope: 'all' };
const head: PolicyUser = { id: 'h', role: 'MANAGER', scope: new Set(['u1', 'u1a']) };
const neighbour: PolicyUser = { id: 'n', role: 'MANAGER', scope: new Set(['u2']) };
const member: PolicyUser = { id: 'm', role: 'MEMBER', scope: new Set() };

describe('відмітки: хто бачить і виправляє', () => {
  it('адміністратор, директор і керівник своєї вертикалі бачать відмітки підрозділу', () => {
    expect(canViewCheckIns(admin, 'u1')).toBe(true);
    expect(canViewCheckIns(director, 'u1')).toBe(true);
    expect(canViewCheckIns(head, 'u1a')).toBe(true);
  });
  it('сусідній керівник і виконавець — ні', () => {
    expect(canViewCheckIns(neighbour, 'u1')).toBe(false);
    expect(canViewCheckIns(member, 'u1')).toBe(false);
  });
  it('виправити відмітку людини може лише той, хто керує її підрозділом', () => {
    expect(canCorrectCheckIn(head, { unitId: 'u1a' })).toBe(true);
    expect(canCorrectCheckIn(director, { unitId: 'u2' })).toBe(true);
    expect(canCorrectCheckIn(neighbour, { unitId: 'u1a' })).toBe(false);
    expect(canCorrectCheckIn(member, { unitId: 'u1a' })).toBe(false);
    expect(canCorrectCheckIn(head, { unitId: null })).toBe(false);
  });
  it('робочі дні змінює лише адміністратор', () => {
    expect(canEditWorkdays(admin)).toBe(true);
    expect(canEditWorkdays(director)).toBe(false);
    expect(canEditWorkdays(head)).toBe(false);
  });
});

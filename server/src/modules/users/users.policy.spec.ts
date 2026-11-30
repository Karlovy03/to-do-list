import { describe, expect, it } from 'vitest';
import { canEditContacts, canSeeMobile } from './users.policy';

const person = (id: string, unitId: string | null, role: 'ADMIN' | 'DIRECTOR' | 'MANAGER' | 'MEMBER' = 'MEMBER') => ({ id, unitId, role });
const target = (mobileVisibility: 'ALL' | 'UNIT', unitId: string | null = 'a') => ({ id: 't', unitId, mobileVisibility });

describe('хто бачить мобільний', () => {
  it('«Усі колеги» — бачить будь-хто', () => {
    expect(canSeeMobile(person('x', 'b'), target('ALL'))).toBe(true);
    expect(canSeeMobile(person('x', null), target('ALL'))).toBe(true);
  });
  it('«Мій підрозділ» — бачить колега з того самого підрозділу', () => {
    expect(canSeeMobile(person('x', 'a'), target('UNIT'))).toBe(true);
  });
  it('«Мій підрозділ» — не бачить колега з іншого підрозділу, навіть керівник чи директор', () => {
    expect(canSeeMobile(person('x', 'b'), target('UNIT'))).toBe(false);
    expect(canSeeMobile(person('x', 'b', 'MANAGER'), target('UNIT'))).toBe(false);
    expect(canSeeMobile(person('x', null, 'DIRECTOR'), target('UNIT'))).toBe(false);
  });
  it('людина без підрозділу з «Мій підрозділ» не відкриває номер іншим без підрозділу', () => {
    expect(canSeeMobile(person('x', null), target('UNIT', null))).toBe(false);
  });
  it('сама людина й адміністратор бачать завжди', () => {
    expect(canSeeMobile(person('t', 'a'), target('UNIT', 'a'))).toBe(true);
    expect(canSeeMobile(person('x', 'b', 'ADMIN'), target('UNIT'))).toBe(true);
  });
});

describe('хто змінює контакти', () => {
  it('сама людина й адміністратор', () => {
    expect(canEditContacts(person('t', 'a'), 't')).toBe(true);
    expect(canEditContacts(person('x', 'b', 'ADMIN'), 't')).toBe(true);
  });
  it('ніхто інший, навіть директор чи керівник', () => {
    expect(canEditContacts(person('x', 'a', 'DIRECTOR'), 't')).toBe(false);
    expect(canEditContacts(person('x', 'a', 'MANAGER'), 't')).toBe(false);
    expect(canEditContacts(person('x', 'a'), 't')).toBe(false);
  });
});

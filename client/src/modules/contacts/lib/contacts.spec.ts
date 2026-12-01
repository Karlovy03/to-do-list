import { describe, expect, it } from 'vitest';
import type { Unit } from '@/shared/api/types';
import type { Contact } from '../api/contacts.api';
import { groupByUnit, matches } from './contacts';

const person = (id: string, fullName: string, unitId: string | null, extra: Partial<Contact> = {}): Contact => ({
  id, fullName, unitId, position: '', role: 'MEMBER', isActive: true, email: '', workPhone: '', mobilePhone: '', avatar: null, ...extra,
});
const unit = (id: string, name: string, parentId: string | null = null): Unit => ({ id, name, parentId, staffCount: null, users: 0, children: 0 });

describe('пошук у «Контактах»', () => {
  const c = person('1', 'Шевченко Оксана Іванівна', 'a', { position: 'Старший інспектор', email: 'o.shevchenko@npu.gov.ua', workPhone: '31-05', mobilePhone: '+380 63 905 71 26' });
  it('за частинами ПІБ у будь-якому порядку й регістрі', () => {
    expect(matches(c, 'оксана шевч')).toBe(true);
    expect(matches(c, 'ШЕВЧЕНКО')).toBe(true);
  });
  it('за посадою й поштою', () => {
    expect(matches(c, 'інспектор')).toBe(true);
    expect(matches(c, 'o.shevchenko')).toBe(true);
  });
  it('за номером — без пробілів і дефісів', () => {
    expect(matches(c, '3105')).toBe(true);
    expect(matches(c, '063 905')).toBe(true);
  });
  it('прихований мобільний не знаходиться за номером', () => {
    expect(matches({ ...c, mobilePhone: null }, '905 71')).toBe(false);
  });
  it('чуже не знаходить', () => {
    expect(matches(c, 'бондар')).toBe(false);
  });
});

describe('групи за підрозділами', () => {
  const units = [unit('d', 'Управління'), unit('b', 'Відділ контролю', 'd'), unit('a', 'Відділ аналітики', 'd')];
  it('у порядку дерева: управління, під ним відділи за абеткою; люди — за абеткою', () => {
    const g = groupByUnit([person('1', 'Ткаченко', 'a'), person('2', 'Бондар', 'a'), person('3', 'Коваленко', 'd'), person('4', 'Савчук', 'b')], units, 'Без підрозділу');
    expect(g.map((x) => [x.name, x.people.map((p) => p.fullName)])).toEqual([
      ['Управління', ['Коваленко']],
      ['Відділ аналітики', ['Бондар', 'Ткаченко']],
      ['Відділ контролю', ['Савчук']],
    ]);
  });
  it('без підрозділу й з невідомим підрозділом — наприкінці; порожніх груп немає', () => {
    const g = groupByUnit([person('1', 'Мельник', null), person('2', 'Бондар', 'gone'), person('3', 'Коваленко', 'd')], units, 'Без підрозділу');
    expect(g.map((x) => [x.name, x.people.length])).toEqual([['Управління', 1], ['Без підрозділу', 2]]);
  });
});

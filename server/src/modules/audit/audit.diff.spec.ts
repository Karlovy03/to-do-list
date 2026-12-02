import { describe, expect, it } from 'vitest';
import { actionFor, created, diff, passwordChanged, removed } from './audit.diff';

describe('журнал дій: «було → стало»', () => {
  it('рядок лише для полів, що справді змінилися, у порядку полів', () => {
    const changes = diff({ role: 'MEMBER', fullName: 'Бондар Андрій', unit: 'Аналітика' }, { unit: 'Контроль', role: 'MANAGER', fullName: 'Бондар Андрій' }, ['fullName', 'role', 'unit']);
    expect(changes).toEqual([
      { field: 'role', from: 'MEMBER', to: 'MANAGER' },
      { field: 'unit', from: 'Аналітика', to: 'Контроль' },
    ]);
  });

  it('поле, якого немає в запиті, не змінювалося — рядка немає', () => {
    expect(diff({ position: 'Інспектор' }, {}, ['position'])).toEqual([]);
  });

  it('переліки порівнюються за вмістом: той самий набір — не зміна, інший — зміна', () => {
    expect(diff({ offsets: [1440, 120] }, { offsets: [1440, 120] }, ['offsets'])).toEqual([]);
    expect(diff({ offsets: [1440, 120] }, { offsets: [120] }, ['offsets'])).toEqual([{ field: 'offsets', from: [1440, 120], to: [120] }]);
  });

  it('«не вказано» → значення — це зміна з from: null', () => {
    expect(diff({ staffCount: null }, { staffCount: 12 }, ['staffCount'])).toEqual([{ field: 'staffCount', from: null, to: 12 }]);
  });

  it('створення — лише «стало», без порожніх полів; видалення — лише «було»', () => {
    expect(created({ login: 'lysenko.m', position: '', unit: null }, ['login', 'position', 'unit'])).toEqual([{ field: 'login', from: null, to: 'lysenko.m' }]);
    expect(removed({ name: 'Сектор', parent: null }, ['name', 'parent'])).toEqual([{ field: 'name', from: 'Сектор', to: null }]);
  });

  it('пароль — лише факт: ні старого, ні нового значення', () => {
    expect(passwordChanged()).toEqual({ field: 'password', from: null, to: null });
  });

  it('назва дії: лише пароль — «пароль»; лише активність — «вимкнено/увімкнено»; інакше — «зміна»', () => {
    expect(actionFor([passwordChanged()])).toBe('password');
    expect(actionFor([{ field: 'isActive', from: true, to: false }])).toBe('deactivate');
    expect(actionFor([{ field: 'isActive', from: false, to: true }])).toBe('activate');
    expect(actionFor([{ field: 'isActive', from: true, to: false }, passwordChanged()])).toBe('update');
  });
});

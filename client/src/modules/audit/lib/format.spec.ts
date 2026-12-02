import { describe, expect, it } from 'vitest';
import type { AuditEntry } from '../api/audit.api';
import { actionText, actorText, groupByDay, targetText, valueText } from './format';

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 'e',
  at: '2026-12-02T08:42:00Z',
  actorId: 'a',
  actorName: 'Коваленко Олександр',
  area: 'USERS',
  action: 'update',
  targetId: 'u',
  targetName: 'Бондар Андрій',
  changes: [],
  ...over,
});

describe('журнал дій: як читати запис', () => {
  it('дія — безособово і з розділу: пароль, вимкнення, створення завдання', () => {
    expect(actionText(entry({ action: 'password' }))).toBe('змінено пароль');
    expect(actionText(entry({ action: 'deactivate' }))).toBe('вимкнено обліковий запис');
    expect(actionText(entry({ area: 'TASKS', action: 'create' }))).toBe('створено завдання');
  });

  it('невідома дія не ламає журнал', () => {
    expect(actionText(entry({ action: 'something_new' }))).toBe('інша дія');
  });

  it('дія системи — «Система»; вивантаження довідки — без цілі', () => {
    expect(actorText(entry({ actorName: '' }))).toBe('Система');
    const e = entry({
      area: 'EXPORTS',
      action: 'download',
      targetName: 'attendance',
    });
    expect(actionText(e)).toBe('вивантажено довідку про вихід на роботу');
    expect(targetText(e)).toBe('');
  });

  it('значення: роль, активність, хвилини, години «не турбувати», порожнє', () => {
    expect(valueText('USERS', 'role', 'MANAGER')).toBe('Керівник');
    expect(valueText('USERS', 'isActive', false)).toBe('Вимкнений');
    expect(valueText('SETTINGS', 'controlIntervalMin', 120)).toBe('2 год');
    expect(valueText('SETTINGS', 'deadlineOffsetsMin', [4320, 90])).toBe('3 дн, 1 год 30 хв');
    expect(valueText('SETTINGS', 'defaultQuietFrom', 8)).toBe('08:00');
    expect(valueText('UNITS', 'parent', null)).toBe('—');
  });

  it('термін — за Києвом; день відсутності — «01.12.2026»', () => {
    // 08:42 UTC — 10:42 у Києві (зима)
    expect(valueText('TASKS', 'deadline', '2026-12-02T08:42:00Z')).toBe('02.12.2026, 10:42');
    expect(valueText('ABSENCES', 'startDay', '2026-12-01')).toBe('01.12.2026');
  });

  it('стан заходу і стан завдання — різні тексти', () => {
    expect(valueText('EVENTS', 'status', 'CANCELLED')).toBe('скасовано');
    expect(valueText('TASKS', 'status', 'NEW')).toBe('Нове');
  });

  it('дні групуються за Києвом: 23:30 UTC 1 грудня — це вже 2 грудня', () => {
    const now = new Date('2026-12-02T10:00:00Z');
    const groups = groupByDay(
      [entry({ id: '1', at: '2026-12-02T08:00:00Z' }), entry({ id: '2', at: '2026-12-01T23:30:00Z' }), entry({ id: '3', at: '2026-12-01T12:00:00Z' })],
      now,
    );
    expect(groups.map((g) => g.items.map((e) => e.id))).toEqual([['1', '2'], ['3']]);
    expect(groups[0].title.startsWith('Сьогодні · ')).toBe(true);
    expect(groups[1].title.startsWith('Учора · ')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { attendanceSheet } from './attendance.sheet';

const row = (unitName: string, listed: number, counts: number[], staff: number | null = null) => ({
  unitName, staff, listed, columns: counts.map((count) => ({ count, names: count ? ['Чайка Юлія'] : [] })),
});

describe('аркуш довідки за зразком', () => {
  const sheet = attendanceSheet([row('Департамент', 6, [1, 0, 2, 0, 0, 2], 19), row('Відділ', 4, [0, 0, 0, 0, 0, 0])], '2026-12-01');
  const cell = (ref: string) => sheet.cells.find((c) => c.ref === ref)?.value;

  it('аркуш названо днем — у книзі за період їх кілька', () => {
    expect(sheet.name).toBe('01.12.2026');
  });
  it('шапка: дата «ДД.ММ.РРРР», колонки причин у порядку форми, об’єднання як у зразку', () => {
    expect(cell('A2')).toBe('про вихід на роботу станом на 09:00 01.12.2026');
    expect(['F5', 'G5', 'H5', 'I5', 'J5', 'K5', 'L5'].map(cell)).toEqual(['Усього', 'відрядження', 'тимчасова непрацездатність', 'відпустка', 'відпустка по догляду за дитиною', 'мобілізовані', 'з інших причин']);
    expect(sheet.merges).toEqual(expect.arrayContaining(['A1:L1', 'A2:L2', 'A4:B5', 'C4:C5', 'D4:D5', 'E4:E5', 'F4:L4', 'A6:B6', 'F6:F7', 'A7:E7']));
  });
  it('на підрозділ — рядок чисел із живими формулами і рядок прізвищ без приміток', () => {
    expect(['C6', 'D6'].map(cell)).toEqual([19, 6]);
    expect(cell('E6')).toEqual({ formula: 'SUM(D6-F6)', value: 1 });
    expect(cell('F6')).toEqual({ formula: 'SUM(G6:L6)', value: 5 });
    expect(['G6', 'H6', 'I6', 'J6', 'K6', 'L6'].map(cell)).toEqual([1, 0, 2, 0, 0, 2]);
    expect(cell('G7')).toBe('Чайка Юлія');
    expect(cell('H7')).toBeNull();
  });
  it('наступний підрозділ — на два рядки нижче; штат не вказано — клітинка порожня', () => {
    expect(cell('A8')).toBe('Відділ');
    expect(cell('C8')).toBeNull();
    expect(cell('E8')).toEqual({ formula: 'SUM(D8-F8)', value: 4 });
    expect(sheet.merges).toEqual(expect.arrayContaining(['A8:B8', 'F8:F9', 'A9:E9']));
  });
});

import { describe, expect, it } from 'vitest';
import { attendanceRows, type ReportUnit } from './attendance';

// департамент із двома відділами; у самого департаменту — директор
const units: ReportUnit[] = [
  { id: 'dept', name: 'Департамент', parentId: null, staffCount: 2 },
  { id: 'control', name: 'Відділ контролю', parentId: 'dept', staffCount: null },
  { id: 'analytics', name: 'Відділ аналітики', parentId: 'dept', staffCount: 6 },
  { id: 'group', name: 'Група звітності', parentId: 'analytics', staffCount: 3 },
];
const people = [
  { id: 'd', fullName: 'Гончаренко Сергій', unitId: 'dept' },
  { id: 'a1', fullName: 'Чайка Юлія', unitId: 'analytics' },
  { id: 'a2', fullName: 'Бондар Андрій', unitId: 'analytics' },
  { id: 'g1', fullName: 'Хижняк Тетяна', unitId: 'group' },
  { id: 'c1', fullName: 'Шевченко Оксана', unitId: 'control' },
];
const dept = units[0];

describe('рядки довідки', () => {
  it('загальна — один рядок на весь департамент разом із підпорядкованими', () => {
    const absences = [{ userId: 'g1', kind: 'VACATION' as const }, { userId: 'c1', kind: 'MOBILIZED' as const }];
    const rows = attendanceRows(dept, 'total', units, people, absences);
    expect(rows.map((r) => [r.unitName, r.staff, r.listed])).toEqual([['Департамент', 11, 5]]);
    expect(rows[0].columns.map((c) => c.count)).toEqual([0, 0, 1, 0, 1, 0]);
  });
  it('за підрозділами: сам департамент, потім відділи за абеткою, кожен разом зі своїм деревом', () => {
    const rows = attendanceRows(dept, 'split', units, people, []);
    expect(rows.map((r) => [r.unitName, r.staff, r.listed])).toEqual([
      ['Департамент', 2, 1],
      ['Відділ аналітики', 9, 3],
      ['Відділ контролю', null, 1],
    ]);
  });
  it('колонки в порядку форми; сімейні й інші — разом у «з інших причин»; прізвища за абеткою', () => {
    const absences = [
      { userId: 'a1', kind: 'VACATION' as const },
      { userId: 'g1', kind: 'VACATION' as const },
      { userId: 'a2', kind: 'FAMILY' as const },
      { userId: 'c1', kind: 'BUSINESS_TRIP' as const },
    ];
    const [, analytics, control] = attendanceRows(dept, 'split', units, people, absences);
    expect(analytics.columns.map((c) => c.count)).toEqual([0, 0, 2, 0, 0, 1]);
    expect(analytics.columns[2].names).toEqual(['Хижняк Тетяна', 'Чайка Юлія']);
    expect(analytics.columns[5].names).toEqual(['Бондар Андрій']);
    expect(control.columns[0]).toEqual({ count: 1, names: ['Шевченко Оксана'] });
  });
  it('підрозділ без підпорядкованих і «за підрозділами» — один рядок', () => {
    const rows = attendanceRows(units[3], 'split', units, people, []);
    expect(rows.map((r) => [r.unitName, r.staff, r.listed])).toEqual([['Група звітності', 3, 1]]);
  });
  it('департамент без власних людей і штату окремим рядком не йде', () => {
    const empty = { ...dept, staffCount: null };
    const rows = attendanceRows(empty, 'split', [empty, ...units.slice(1)], people.filter((p) => p.unitId !== 'dept'), []);
    expect(rows.map((r) => r.unitName)).toEqual(['Відділ аналітики', 'Відділ контролю']);
  });
  it('запізнення — у «з інших причин» з приміткою і рахується відсутнім на 09:00', () => {
    const late = [{ userId: 'a2', label: 'Бондар Андрій (запізнення: транспорт)' }];
    const [row] = attendanceRows(dept, 'total', units, people, [{ userId: 'a1', kind: 'FAMILY' as const }], late);
    expect(row.columns[5]).toEqual({ count: 2, names: ['Бондар Андрій (запізнення: транспорт)', 'Чайка Юлія'] });
  });
  it('відсутність важливіша за відмітку «запізнююсь»', () => {
    const [row] = attendanceRows(dept, 'total', units, people, [{ userId: 'a2', kind: 'SICK_LEAVE' as const }], [{ userId: 'a2', label: 'Бондар Андрій (запізнення)' }]);
    expect(row.columns.map((c) => c.count)).toEqual([0, 1, 0, 0, 0, 0]);
  });
});

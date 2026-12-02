import type { AbsenceKind } from '@prisma/client';
import { subtreeIds } from '../../units';

/**
 * Довідка про вихід на роботу (ADR-0026): рядок на структурний підрозділ, колонки — причини відсутності
 * в порядку паперової форми. «Сімейні обставини» йдуть у «з інших причин».
 */
export const REPORT_COLUMNS: AbsenceKind[][] = [['BUSINESS_TRIP'], ['SICK_LEAVE'], ['VACATION'], ['CHILD_CARE'], ['MOBILIZED'], ['FAMILY', 'OTHER']];

export interface ReportUnit {
  id: string;
  name: string;
  parentId: string | null;
  staffCount: number | null;
}

export interface ReportPerson {
  id: string;
  fullName: string;
  unitId: string | null;
}

export interface ReportAbsence {
  userId: string;
  kind: AbsenceKind;
}

/** Запізнення дня (ADR-0031): на 09:00 людини на місці немає — «з інших причин», ім'я вже з приміткою */
export interface ReportLate {
  userId: string;
  label: string;
}

/** Колонка «з інших причин» — остання у формі */
const OTHER_COLUMN = REPORT_COLUMNS.length - 1;

export interface AttendanceRow {
  unitName: string;
  /** null — штат не вказано в жодному з підрозділів рядка */
  staff: number | null;
  listed: number;
  columns: { count: number; names: string[] }[];
}

const byName = (a: string, b: string) => a.localeCompare(b, 'uk');

/** «Загальна» — один рядок на весь підрозділ разом із підпорядкованими; «за підрозділами» — рядок на кожен прямий */
export type ReportMode = 'total' | 'split';

/** Які підрозділи стають рядками: за підрозділами — кожен прямий нащадок разом зі своїм деревом */
function groupsOf(root: ReportUnit, mode: ReportMode, units: ReportUnit[], people: ReportPerson[]) {
  const children = units.filter((u) => u.parentId === root.id).sort((a, b) => byName(a.name, b.name));
  if (mode === 'total' || children.length === 0) return [{ unit: root, ids: subtreeIds(root.id, units) }];
  // люди чи штат самого керівного підрозділу — окремим рядком перед підпорядкованими
  const own = people.some((p) => p.unitId === root.id) || root.staffCount !== null ? [{ unit: root, ids: new Set([root.id]) }] : [];
  return [...own, ...children.map((c) => ({ unit: c, ids: subtreeIds(c.id, units) }))];
}

/**
 * Людей на день: absences — відсутності саме цього дня (у людини їх не більше однієї);
 * late — запізнення того ж дня; відсутність важливіша за відмітку.
 */
export function attendanceRows(
  root: ReportUnit,
  mode: ReportMode,
  units: ReportUnit[],
  people: ReportPerson[],
  absences: ReportAbsence[],
  late: ReportLate[] = [],
): AttendanceRow[] {
  const kindOf = new Map(absences.map((a) => [a.userId, a.kind]));
  const lateOf = new Map(late.filter((l) => !kindOf.has(l.userId)).map((l) => [l.userId, l.label]));
  return groupsOf(root, mode, units, people).map(({ unit, ids }) => {
    const staffed = units.filter((u) => ids.has(u.id) && u.staffCount !== null);
    const members = people.filter((p) => p.unitId !== null && ids.has(p.unitId));
    const columns = REPORT_COLUMNS.map((kinds, i) => {
      const names = members
        .filter((p) => {
          const kind = kindOf.get(p.id);
          return kind !== undefined && kinds.includes(kind);
        })
        .map((p) => p.fullName);
      if (i === OTHER_COLUMN) for (const p of members) if (lateOf.has(p.id)) names.push(lateOf.get(p.id)!);
      names.sort(byName);
      return { count: names.length, names };
    });
    return {
      unitName: unit.name,
      staff: staffed.length ? staffed.reduce((n, u) => n + (u.staffCount ?? 0), 0) : null,
      listed: members.length,
      columns,
    };
  });
}

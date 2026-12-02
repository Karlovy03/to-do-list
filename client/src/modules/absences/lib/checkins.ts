import type { Absence, Person } from '@/shared/api/types';
import type { CheckIn } from '../api/checkins.api';
import { absenceOf } from './absence';

/** як на сервері: коротка причина запізнення */
export const MAX_NOTE = 120;

export interface CheckInGroups {
  atWork: { person: Person; checkIn: CheckIn }[];
  late: { person: Person; checkIn: CheckIn }[];
  missing: Person[];
}

/** Відмітки людей на день; відсутні в день не рахуються — відсутність важливіша за відмітку (ADR-0031) */
export function checkInGroups(people: Person[], absences: Absence[], checkIns: CheckIn[], day: string): CheckInGroups {
  const byUser = new Map(checkIns.map((c) => [c.userId, c]));
  const groups: CheckInGroups = { atWork: [], late: [], missing: [] };
  for (const person of people) {
    if (absenceOf(absences, person.id, day)) continue;
    const checkIn = byUser.get(person.id);
    if (!checkIn) groups.missing.push(person);
    else if (checkIn.status === 'LATE') groups.late.push({ person, checkIn });
    else groups.atWork.push({ person, checkIn });
  }
  // на роботі — у порядку приходу; виправлені керівником (без часу) — у кінці
  groups.atWork.sort((a, b) => (a.checkIn.at === b.checkIn.at ? 0 : a.checkIn.at === null ? 1 : b.checkIn.at === null ? -1 : a.checkIn.at < b.checkIn.at ? -1 : 1));
  return groups;
}

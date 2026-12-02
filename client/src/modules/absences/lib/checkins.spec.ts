import { describe, expect, it } from 'vitest';
import type { Absence, Person } from '@/shared/api/types';
import type { CheckIn } from '../api/checkins.api';
import { checkInGroups } from './checkins';

const person = (id: string): Person => ({ id, fullName: id, position: '', role: 'MEMBER', unitId: 'u', isActive: true });
const mark = (userId: string, status: CheckIn['status'], at: string | null): CheckIn => ({ userId, status, note: '', at, correctedBy: null });
const absence = { id: 'a', kind: 'VACATION', startDay: '2026-12-01', endDay: '2026-12-05', person: person('d') } as unknown as Absence;

describe('checkInGroups', () => {
  it('ділить людей на «на роботі», «запізнюються» і «не відмітились», відсутніх пропускає', () => {
    const g = checkInGroups([person('a'), person('b'), person('c'), person('d')], [absence], [mark('b', 'LATE', null), mark('a', 'AT_WORK', '2026-12-03T06:50:00Z')], '2026-12-03');
    expect(g.atWork.map((x) => x.person.id)).toEqual(['a']);
    expect(g.late.map((x) => x.person.id)).toEqual(['b']);
    expect(g.missing.map((p) => p.id)).toEqual(['c']);
  });

  it('на роботі — за часом відмітки, виправлені керівником — у кінці', () => {
    const g = checkInGroups([person('a'), person('b'), person('c')], [], [mark('a', 'AT_WORK', null), mark('b', 'AT_WORK', '2026-12-03T06:55:00Z'), mark('c', 'AT_WORK', '2026-12-03T06:41:00Z')], '2026-12-03');
    expect(g.atWork.map((x) => x.person.id)).toEqual(['c', 'b', 'a']);
  });
});

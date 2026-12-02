import { describe, expect, it } from 'vitest';
import { checkInDue, planCheckIns, readSent } from './checkin-plan';

const at = (h: number, m: number) => h * 60 + m;
const none = { reminded: '', summarized: '' };

describe('коли нагадувати про відмітку', () => {
  it('о 8:55 — нагадування, о 9:10 — зведення; раніше нічого', () => {
    expect(checkInDue(at(8, 54), '2026-12-02', none)).toEqual({ remind: false, summary: false });
    expect(checkInDue(at(8, 55), '2026-12-02', none)).toEqual({ remind: true, summary: false });
    expect(checkInDue(at(9, 10), '2026-12-02', none)).toEqual({ remind: true, summary: true });
  });
  it('сервер піднявся о 9:20 — нагадування ще йде; після 9:30 — уже ні', () => {
    expect(checkInDue(at(9, 20), '2026-12-02', none).remind).toBe(true);
    expect(checkInDue(at(9, 30), '2026-12-02', none).remind).toBe(false);
    expect(checkInDue(at(12, 0), '2026-12-02', none).summary).toBe(false);
  });
  it('раз на день: сьогодні вже надіслано — більше ні; учорашнє не заважає', () => {
    expect(checkInDue(at(9, 15), '2026-12-02', { reminded: '2026-12-02', summarized: '2026-12-02' })).toEqual({ remind: false, summary: false });
    expect(checkInDue(at(9, 15), '2026-12-02', { reminded: '2026-12-01', summarized: '2026-12-01' })).toEqual({ remind: true, summary: true });
  });
  it('зіпсований запис — ніби ще не надсилали', () => {
    expect(readSent({ reminded: 5 })).toEqual(none);
    expect(readSent(null)).toEqual(none);
  });
});

describe('кому нагадувати', () => {
  const people = ['a', 'b', 'c', 'd'];
  it('лише тим, хто не відмітився й не відсутній', () => {
    const plan = planCheckIns({ due: { remind: true, summary: false }, people, admins: ['adm'], marked: new Set(['a']), absent: new Set(['b']) });
    expect(plan).toEqual({ remind: ['c', 'd'], summary: null });
  });
  it('зведення — адміністраторам, які не відсутні, з кількістю тих, хто не відмітився', () => {
    const plan = planCheckIns({ due: { remind: false, summary: true }, people, admins: ['adm', 'adm2'], marked: new Set(['a', 'c']), absent: new Set(['adm2']) });
    expect(plan).toEqual({ remind: [], summary: { to: ['adm'], missing: 2 } });
  });
  it('відмітились усі — зведення немає', () => {
    const plan = planCheckIns({ due: { remind: true, summary: true }, people, admins: ['adm'], marked: new Set(people), absent: new Set() });
    expect(plan).toEqual({ remind: [], summary: null });
  });
});

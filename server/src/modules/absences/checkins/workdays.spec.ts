import { describe, expect, it } from 'vitest';
import { isWorkday, readWorkdays, tidyWorkdays, workdaysSchema } from './workdays';

describe('робочі дні', () => {
  const none = { on: [], off: [] };
  it('понеділок–п’ятниця робочі, субота й неділя — ні', () => {
    expect(isWorkday('2026-12-07', none)).toBe(true); // понеділок
    expect(isWorkday('2026-12-11', none)).toBe(true); // п'ятниця
    expect(isWorkday('2026-12-12', none)).toBe(false); // субота
    expect(isWorkday('2026-12-13', none)).toBe(false); // неділя
  });
  it('винятки адміністратора важливіші за день тижня', () => {
    const w = { on: ['2026-12-12'], off: ['2026-12-07'] };
    expect(isWorkday('2026-12-12', w)).toBe(true);
    expect(isWorkday('2026-12-07', w)).toBe(false);
  });
  it('день не може бути водночас робочим і вихідним', () => {
    expect(workdaysSchema.safeParse({ on: ['2026-12-12'], off: ['2026-12-12'] }).success).toBe(false);
  });
  it('зіпсоване збережене значення — без винятків', () => {
    expect(readWorkdays({ on: 'x' })).toEqual({ on: [], off: [] });
    expect(readWorkdays(undefined)).toEqual({ on: [], off: [] });
  });
  it('прибирає повтори й сортує', () => {
    expect(tidyWorkdays({ on: ['2026-12-13', '2026-12-12', '2026-12-13'], off: [] })).toEqual({ on: ['2026-12-12', '2026-12-13'], off: [] });
  });
});

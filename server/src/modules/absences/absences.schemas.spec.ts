import { describe, expect, it } from 'vitest';
import { attendanceQuery } from './absences.schemas';

describe('запит довідки', () => {
  const q = (from: string, to: string) => attendanceQuery.safeParse({ from, to, unitId: 'u' });
  it('за замовчуванням — загальна', () => {
    expect(attendanceQuery.parse({ from: '2026-12-01', to: '2026-12-01', unitId: 'u' }).mode).toBe('total');
  });
  it('період — до 31 дня, кінець не раніше початку', () => {
    expect(q('2026-12-01', '2026-12-31').success).toBe(true);
    expect(q('2026-12-01', '2027-01-01').success).toBe(false);
    expect(q('2026-12-02', '2026-12-01').success).toBe(false);
  });
});

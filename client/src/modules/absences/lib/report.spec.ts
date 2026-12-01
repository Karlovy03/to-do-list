import { describe, expect, it } from 'vitest';
import { dotted, spanDays } from './report';

describe('період довідки', () => {
  it('день — «ДД.ММ.РРРР»', () => expect(dotted('2026-12-01')).toBe('01.12.2026'));
  it('кінці включно, через межу місяця й переведення годинника', () => {
    expect(spanDays('2026-12-01', '2026-12-01')).toBe(1);
    expect(spanDays('2026-11-29', '2026-12-02')).toBe(4);
    expect(spanDays('2027-03-27', '2027-03-30')).toBe(4);
  });
});

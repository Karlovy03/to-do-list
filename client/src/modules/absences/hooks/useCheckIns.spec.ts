import { describe, expect, it } from 'vitest';
import type { MyCheckIn } from '../api/checkins.api';
import { optimistic } from './useCheckIns';

const morning: MyCheckIn = { day: '2026-12-03', workday: true, absent: false, required: true, checkIn: null };

describe('оптимістична відмітка', () => {
  it('чип з’являється одразу: статус і примітка вже в даних', () => {
    const next = optimistic(morning, { status: 'LATE', note: 'лікар' });
    expect(next.checkIn).toMatchObject({ status: 'LATE', note: 'лікар', correctedBy: null });
    expect(next.day).toBe('2026-12-03');
  });

  it('зміна з чипа лишає людину тією самою', () => {
    const marked = { ...morning, checkIn: { userId: 'u1', status: 'AT_WORK' as const, note: '', at: null, correctedBy: null } };
    expect(optimistic(marked, { status: 'LATE' }).checkIn).toMatchObject({ userId: 'u1', status: 'LATE', note: '' });
  });
});

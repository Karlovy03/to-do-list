import { api } from '@/shared/api/client';

/** Відмітка присутності (ADR-0031): «на роботі» чи «запізнююсь»; відсутність — окремий запис */
export type CheckInStatus = 'AT_WORK' | 'LATE';

export interface CheckIn {
  userId: string;
  status: CheckInStatus;
  note: string;
  /** час, коли людина відмітилась сама; після правки керівника — null */
  at: string | null;
  /** хто виправив; null — людина відмітилась сама */
  correctedBy: string | null;
}

export interface MyCheckIn {
  day: string;
  workday: boolean;
  absent: boolean;
  /** картку «Сьогодні» показуємо: робочий день, є підрозділ і людина не відсутня */
  required: boolean;
  checkIn: CheckIn | null;
}

export interface UnitCheckIns {
  day: string;
  workday: boolean;
  checkIns: CheckIn[];
}

export interface MarkInput {
  status: CheckInStatus;
  note?: string;
}

export const checkInKeys = {
  all: ['checkins'] as const,
  mine: ['checkins', 'me'] as const,
  unit: (day: string, unitId: string) => ['checkins', 'unit', day, unitId] as const,
};

export const checkInsApi = {
  mine: () => api<MyCheckIn>('/checkins/me'),
  mark: (input: MarkInput) => api<MyCheckIn>('/checkins/me', { method: 'PUT', body: input }),
  list: (day: string, unitId: string) => api<UnitCheckIns>('/checkins', { query: { day, unitId } }),
  /** правка керівника; status null — зняти відмітку */
  correct: (userId: string, day: string, input: { status: CheckInStatus | null; note?: string }) =>
    api<unknown>(`/checkins/${userId}/${day}`, { method: 'PUT', body: input }),
};

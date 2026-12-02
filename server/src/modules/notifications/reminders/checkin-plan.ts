/**
 * Щоденна відмітка (ADR-0031) — чиста функція: кому нагадати о 8:55 і чи надіслати адміністраторам зведення о 9:10.
 * Вікна, а не точна хвилина: якщо сервер був недоступний рівно о 8:55, нагадування піде, щойно він підніметься.
 */
export const REMIND_FROM = 8 * 60 + 55;
export const REMIND_UNTIL = 9 * 60 + 30;
export const SUMMARY_FROM = 9 * 60 + 10;
export const SUMMARY_UNTIL = 12 * 60;

/** Дні, коли вже нагадали й надіслали зведення — «РРРР-ММ-ДД»; '' — ще ніколи */
export interface CheckInSent {
  reminded: string;
  summarized: string;
}

export function readSent(stored: unknown): CheckInSent {
  const v = (stored && typeof stored === 'object' ? stored : {}) as Record<string, unknown>;
  return { reminded: typeof v.reminded === 'string' ? v.reminded : '', summarized: typeof v.summarized === 'string' ? v.summarized : '' };
}

/** Що з двох припадає на цю хвилину і ще не зроблено сьогодні */
export function checkInDue(minuteOfDay: number, today: string, sent: CheckInSent) {
  return {
    remind: minuteOfDay >= REMIND_FROM && minuteOfDay < REMIND_UNTIL && sent.reminded !== today,
    summary: minuteOfDay >= SUMMARY_FROM && minuteOfDay < SUMMARY_UNTIL && sent.summarized !== today,
  };
}

export interface CheckInPlanInput {
  due: { remind: boolean; summary: boolean };
  /** усі, хто в стройовій (активні, з підрозділом) */
  people: string[];
  admins: string[];
  marked: ReadonlySet<string>;
  absent: ReadonlySet<string>;
}

export interface CheckInPlan {
  remind: string[];
  summary: { to: string[]; missing: number } | null;
}

export function planCheckIns({ due, people, admins, marked, absent }: CheckInPlanInput): CheckInPlan {
  const missing = people.filter((id) => !marked.has(id) && !absent.has(id));
  const to = admins.filter((id) => !absent.has(id));
  return {
    remind: due.remind ? missing : [],
    summary: due.summary && missing.length && to.length ? { to, missing: missing.length } : null,
  };
}

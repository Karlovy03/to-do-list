import { z } from 'zod';
import { dayDate } from '../../../core/time';

/**
 * Робочі дні для щоденної відмітки (ADR-0031): понеділок–п'ятниця; у воєнний стан свята не вихідні.
 * Адміністратор задає винятки: робочий вихідний (on) і неробочий будній (off).
 */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Винятків багато не буває: рік — це кілька десятків днів */
const MAX_EXCEPTIONS = 100;

export const workdaysSchema = z
  .object({ on: z.array(day).max(MAX_EXCEPTIONS), off: z.array(day).max(MAX_EXCEPTIONS) })
  .refine((w) => !w.on.some((d) => w.off.includes(d)), { message: 'workdays_both' });

export type Workdays = z.infer<typeof workdaysSchema>;

export const NO_EXCEPTIONS: Workdays = { on: [], off: [] };

/** Збережене значення — з бази: зіпсоване не ламає відмітку, а вважається «без винятків» */
export function readWorkdays(stored: unknown): Workdays {
  const parsed = workdaysSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_EXCEPTIONS;
}

export function isWorkday(dayKey: string, w: Workdays): boolean {
  if (w.off.includes(dayKey)) return false;
  if (w.on.includes(dayKey)) return true;
  const dow = dayDate(dayKey).getUTCDay();
  return dow !== 0 && dow !== 6;
}

/** Без повторів і за порядком днів — так зберігаємо й показуємо */
export const tidyWorkdays = (w: Workdays): Workdays => ({ on: [...new Set(w.on)].sort(), off: [...new Set(w.off)].sort() });

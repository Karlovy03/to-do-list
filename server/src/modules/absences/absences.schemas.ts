import { z } from 'zod';

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), { message: 'bad_day' });
const kind = z.enum(['VACATION', 'SICK_LEAVE', 'FAMILY', 'BUSINESS_TRIP', 'CHILD_CARE', 'MOBILIZED', 'OTHER']);

/** Кому — собі (без userId) або підлеглому; дні — київські, кінець включно */
export const createAbsenceSchema = z.object({
  userId: z.string().min(1).max(40).optional(),
  kind,
  startDay: day,
  endDay: day,
});

export const updateAbsenceSchema = z.object({ kind, startDay: day, endDay: day }).partial();

/** Період, що перетинається з відсутностями; до року — «мої» й підказки при дорученні беруть рік наперед */
export const listAbsencesQuery = z
  .object({ from: day, to: day })
  .refine((q) => q.to >= q.from && Date.parse(q.to) - Date.parse(q.from) <= 366 * 864e5, { message: 'bad_range' });

/** Найдовший період довідки: аркуш на кожен день, тож місяць — уже 31 аркуш */
export const MAX_REPORT_DAYS = 31;

/** Довідка про вихід на роботу: період (аркуш на день), підрозділ, загальна чи за підрозділами (ADR-0026) */
export const attendanceQuery = z
  .object({
    from: day,
    to: day,
    unitId: z.string().min(1).max(40),
    mode: z.enum(['total', 'split']).default('total'),
  })
  .refine((q) => q.to >= q.from && Date.parse(q.to) - Date.parse(q.from) < MAX_REPORT_DAYS * 864e5, { message: 'bad_range' });

export type CreateAbsenceInput = z.infer<typeof createAbsenceSchema>;
export type UpdateAbsenceInput = z.infer<typeof updateAbsenceSchema>;
export type ListAbsencesQuery = z.infer<typeof listAbsencesQuery>;
export type AttendanceQuery = z.infer<typeof attendanceQuery>;

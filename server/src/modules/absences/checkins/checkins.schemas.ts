import { z } from 'zod';

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), { message: 'bad_day' });
const status = z.enum(['AT_WORK', 'LATE']);
/** Причина запізнення — коротко, як у примітці паперової довідки */
export const MAX_NOTE = 120;
const note = z.string().trim().max(MAX_NOTE).default('');

/** Своя відмітка — лише на сьогодні: день рахує сервер */
export const markSchema = z.object({ status, note });

/** Правка керівника: стан або null — «без відмітки» */
export const correctSchema = z.object({ status: status.nullable(), note });

export const listCheckInsQuery = z.object({ day, unitId: z.string().min(1).max(40) });

export const dayParam = day;

export type MarkInput = z.infer<typeof markSchema>;
export type CorrectInput = z.infer<typeof correctSchema>;
export type ListCheckInsQuery = z.infer<typeof listCheckInsQuery>;

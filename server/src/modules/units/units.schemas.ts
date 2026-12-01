import { z } from 'zod';

const name = z.string().trim().min(2).max(200);
const parentId = z.string().min(1).nullable();
/** штатна чисельність самого підрозділу, без підпорядкованих; null — не вказано (ADR-0026) */
const staffCount = z.number().int().min(0).max(100000).nullable();

export const createUnitSchema = z.object({ name, parentId: parentId.default(null), staffCount: staffCount.default(null) });
// без default — інакше відсутнє поле затерло б батьківський підрозділ
export const updateUnitSchema = z.object({ name, parentId, staffCount }).partial();

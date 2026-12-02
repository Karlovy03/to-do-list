import { z } from 'zod';
import { tx } from '../../core/texts';

/** Слово-підтвердження перевіряє і сервер: випадковий запит без нього базу не замінить */
export const restoreBody = z.object({ confirm: z.string() }).refine((b) => b.confirm === tx('backups.restore.word'), { path: ['confirm'] });

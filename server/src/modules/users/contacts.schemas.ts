import { z } from 'zod';

// службовий стаціонарний без коду країни: «25-14», «254-12-07» (рішення власника, ADR-0025)
export const WORK_PHONE_RE = /^\d{2,3}-\d{2}(-\d{2})?$/;

/** Мобільний у будь-якому звичному записі → «+380 67 412 35 08»; не український номер — null */
export function normalizeMobile(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, '');
  const m = digits.match(/^(?:\+?38)?(0\d{9})$/);
  if (!m) return null;
  const d = m[1];
  return `+38${d[0]} ${d.slice(1, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

const email = z.union([z.literal(''), z.email().max(120)]);
const workPhone = z.union([z.literal(''), z.string().regex(WORK_PHONE_RE)]);
const mobilePhone = z
  .string()
  .max(30)
  .transform((v, ctx) => {
    if (v.trim() === '') return '';
    const n = normalizeMobile(v);
    if (!n) ctx.addIssue({ code: 'custom', message: 'mobile_invalid' });
    return n ?? '';
  });

/** Пошта й телефони; "" — прибрати. Без default: відсутнє поле не змінюється */
export const contactFields = {
  email: z.string().trim().toLowerCase().pipe(email),
  workPhone: z.string().trim().pipe(workPhone),
  mobilePhone,
};

export const contactsSchema = z
  .object({ ...contactFields, mobileVisibility: z.enum(['ALL', 'UNIT']) })
  .partial();

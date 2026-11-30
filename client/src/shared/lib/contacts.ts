import type { ContactFields } from '../api/types';

/*
 * Ті самі правила, що й на сервері (users/contacts.schemas.ts, ADR-0025) — щоб помилка стояла біля поля.
 * Остаточно вирішує сервер.
 */
const WORK_PHONE_RE = /^\d{2,3}-\d{2}(-\d{2})?$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ContactErrors = Partial<Record<keyof ContactFields, string>>;

export const mobileOk = (raw: string) => /^(?:\+?38)?0\d{9}$/.test(raw.replace(/[\s()-]/g, ''));

export function checkContacts(v: ContactFields): ContactErrors {
  const e: ContactErrors = {};
  if (v.email.trim() && !EMAIL_RE.test(v.email.trim())) e.email = 'shared.contacts.email_invalid';
  if (v.workPhone.trim() && !WORK_PHONE_RE.test(v.workPhone.trim())) e.workPhone = 'shared.contacts.work_phone_invalid';
  if (v.mobilePhone.trim() && !mobileOk(v.mobilePhone)) e.mobilePhone = 'shared.contacts.mobile_invalid';
  return e;
}

export const trimContacts = (v: ContactFields): ContactFields => ({ email: v.email.trim(), workPhone: v.workPhone.trim(), mobilePhone: v.mobilePhone.trim() });

/** Посилання для дзвінка: мобільний — повністю; службовий короткий номер телефон набере як є */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

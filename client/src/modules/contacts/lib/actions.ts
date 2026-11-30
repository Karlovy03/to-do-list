import { telHref } from '@/shared/lib/contacts';
import type { Contact } from '../api/contacts.api';

/** Номер для кнопки дзвінка: службовий, а без нього — мобільний, якщо його видно */
export const callNumber = (c: Contact) => c.workPhone || c.mobilePhone || '';

/** tel: і mailto: відкриває телефон чи поштова програма; сторінка лишається */
export const call = (phone: string) => window.location.assign(telHref(phone));
export const write = (email: string) => window.location.assign(`mailto:${email}`);

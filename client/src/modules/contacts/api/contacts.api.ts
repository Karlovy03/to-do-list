import { api } from '@/shared/api/client';
import type { Person } from '@/shared/api/types';

/** Колега в «Контактах» (ADR-0025): мобільний, прихований від мене, — null; "" — не вказано */
export interface Contact extends Person {
  email: string;
  workPhone: string;
  mobilePhone: string | null;
  avatar: string | null;
}

export const contactsApi = {
  list: () => api<Contact[]>('/users/contacts'),
};

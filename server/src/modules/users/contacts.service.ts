import type { User } from '@prisma/client';
import type { z } from 'zod';
import { forbidden, notFound } from '../../core/http-error';
import { toAvatar } from './avatar.image';
import type { contactsSchema } from './contacts.schemas';
import { canEditContacts } from './users.policy';
import { usersRepository } from './users.repository';

/** Пошта, телефони й фото (ADR-0025). Хто може — лише users.policy */
export const contactsService = {
  /** «Контакти»: усі активні колеги — так само, як у виборі виконавця */
  list: () => usersRepository.list(false),

  async update(actor: User, id: string, input: z.infer<typeof contactsSchema>) {
    if (!canEditContacts(actor, id)) throw forbidden();
    if (!(await usersRepository.findById(id))) throw notFound();
    return usersRepository.update(id, input);
  },

  async setAvatar(actor: User, id: string, file: Buffer) {
    if (!canEditContacts(actor, id)) throw forbidden();
    if (!(await usersRepository.findById(id))) throw notFound();
    return usersRepository.setAvatar(id, await toAvatar(file));
  },

  async removeAvatar(actor: User, id: string) {
    if (!canEditContacts(actor, id)) throw forbidden();
    if (!(await usersRepository.findById(id))) throw notFound();
    return usersRepository.removeAvatar(id);
  },

  async avatar(id: string) {
    const a = await usersRepository.getAvatar(id);
    if (!a) throw notFound();
    return a.data;
  },
};

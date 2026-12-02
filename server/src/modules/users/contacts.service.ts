import type { User } from '@prisma/client';
import type { z } from 'zod';
import { forbidden, notFound } from '../../core/http-error';
import { transaction } from '../../core/prisma';
import { toAvatar } from './avatar.image';
import type { contactsSchema } from './contacts.schemas';
import { canEditContacts } from './users.policy';
import { usersRepository } from './users.repository';
import { auditRepository } from '../audit';
import { avatarRemovedEntry } from './users.audit';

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
    const target = await usersRepository.findById(id);
    if (!target) throw notFound();
    // своє фото людина прибирає сама, без запису; чуже прибирає лише адміністратор — це в журнал (ADR-0028)
    if (actor.id === id || !target.avatarAt) return usersRepository.removeAvatar(id);
    return transaction(async (db) => {
      const user = await usersRepository.removeAvatar(id, db);
      await auditRepository.add(avatarRemovedEntry(actor, target), db);
      return user;
    });
  },

  async avatar(id: string) {
    const a = await usersRepository.getAvatar(id);
    if (!a) throw notFound();
    return a.data;
  },
};

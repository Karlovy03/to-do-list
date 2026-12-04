import { createHash } from 'node:crypto';
import type { Prisma, User } from '@prisma/client';
import { conflict, notFound } from '../../core/http-error';
import { announce } from '../live';
import { messageKeysRepository as keys } from './message-keys.repository';
import { serializeLink } from './messages.serializer';

/** Зобов'язання нового пристрою: base64(SHA-256(newPub)). Перевіряють і сервер, і старий пристрій */
export const linkCommit = (newPub: string) => createHash('sha256').update(newPub, 'utf8').digest('base64');

const announceSelf = (userId: string, id: string) => announce({ t: 'msglink', id }, (v) => v.id === userId);

/**
 * Підключення нового пристрою з уже підключеного (ADR-0036). Сервер лише переносить кроки між пристроями
 * однієї людини і стежить за порядком: новий фіксує ключ (commit) → старий показує свій → новий розкриває →
 * обидва показують 3 числа → старий запечатує ключ облікового запису для нового. Підмінити ключ непомітно сервер не може:
 * числа рахуються з обох відкритих ключів, а новий зафіксував свій до того, як побачив старий.
 */
export const deviceLinksService = {
  async create(user: User, label: string, commit: string) {
    if (!(await keys.find(user.id))) throw conflict('no_key');
    const link = await keys.createLink(user.id, label, commit);
    announceSelf(user.id, link.id);
    return { link: serializeLink(link) };
  },

  async open(user: User) {
    return { links: (await keys.openLinks(user.id)).map(serializeLink) };
  },

  async get(user: User, id: string) {
    const link = await keys.findLink(user.id, id);
    if (!link) throw notFound();
    return { link: serializeLink(link) };
  },

  async offer(user: User, id: string, oldPub: string) {
    return step(user, id, 'WAITING', { oldPub, status: 'OFFERED' });
  },

  async reveal(user: User, id: string, newPub: string) {
    const link = await keys.findLink(user.id, id);
    if (!link) throw notFound();
    if (linkCommit(newPub) !== link.commit) throw conflict('link_commit');
    return step(user, id, 'OFFERED', { newPub, status: 'REVEALED' });
  },

  async seal(user: User, id: string, sealed: Prisma.InputJsonValue) {
    return step(user, id, 'REVEALED', { sealed, status: 'SEALED' });
  },

  /** «Це не я» чи числа не збіглися — запит закрито, ключ не передано */
  async reject(user: User, id: string) {
    const link = await keys.findLink(user.id, id);
    if (!link) throw notFound();
    if (link.status === 'SEALED' || link.status === 'REJECTED') return { link: serializeLink(link) };
    await keys.advanceLink(id, link.status, { status: 'REJECTED', sealed: undefined });
    announceSelf(user.id, id);
    return deviceLinksService.get(user, id);
  },
};

async function step(user: User, id: string, from: 'WAITING' | 'OFFERED' | 'REVEALED', data: Prisma.DeviceLinkUpdateManyMutationInput) {
  if (!(await keys.findLink(user.id, id))) throw notFound();
  if (!(await keys.advanceLink(id, from, data))) throw conflict('link_state');
  announceSelf(user.id, id);
  return deviceLinksService.get(user, id);
}

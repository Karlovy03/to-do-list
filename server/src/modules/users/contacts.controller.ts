import type { Request, Response } from 'express';
import { currentUser } from '../../core/auth';
import { param } from '../../core/http-error';
import { contactsService } from './contacts.service';
import { contactUser } from './users.serializer';

export const contactsController = {
  async list(req: Request, res: Response) {
    const viewer = currentUser(req);
    res.json((await contactsService.list()).map((u) => contactUser(u, viewer)));
  },

  /** Адреса містить версію фото (?v=…): нове фото — нова адреса, тож цю відповідь можна кешувати назавжди */
  async avatar(req: Request, res: Response) {
    const data = await contactsService.avatar(param(req, 'id'));
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    res.send(Buffer.from(data));
  },

  async removeAvatar(req: Request, res: Response) {
    await contactsService.removeAvatar(currentUser(req), param(req, 'id'));
    res.status(204).end();
  },
};

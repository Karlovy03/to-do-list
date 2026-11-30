import type { Request, Response } from 'express';
import { currentUser, isNativeClient, setSessionCookie } from '../../core/auth';
import { contactsSchema, contactsService, selfUser } from '../users';
import { passwordChangeSchema, prefsSchema } from './profile.schemas';
import { profileService } from './profile.service';

export const profileController = {
  async updatePrefs(req: Request, res: Response) {
    const user = await profileService.updatePrefs(currentUser(req), prefsSchema.parse(req.body));
    res.json(selfUser(user));
  },

  async updateContacts(req: Request, res: Response) {
    const me = currentUser(req);
    res.json(selfUser(await contactsService.update(me, me.id, contactsSchema.parse(req.body))));
  },

  async setAvatar(req: Request, res: Response) {
    const me = currentUser(req);
    // receiveAvatar гарантує файл
    res.json(selfUser(await contactsService.setAvatar(me, me.id, req.file!.buffer)));
  },

  async removeAvatar(req: Request, res: Response) {
    const me = currentUser(req);
    res.json(selfUser(await contactsService.removeAvatar(me, me.id)));
  },

  async changePassword(req: Request, res: Response) {
    const { current, next } = passwordChangeSchema.parse(req.body);
    const token = await profileService.changePassword(currentUser(req), current, next);
    if (isNativeClient(req)) {
      res.json({ ok: true, token });
      return;
    }
    setSessionCookie(res, token);
    res.json({ ok: true });
  },
};

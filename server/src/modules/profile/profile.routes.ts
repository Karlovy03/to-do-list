import { Router } from 'express';
import { receiveAvatar } from '../users';
import { profileController } from './profile.controller';

export const profileRouter = Router();

profileRouter.put('/prefs', profileController.updatePrefs);
profileRouter.put('/password', profileController.changePassword);
profileRouter.put('/contacts', profileController.updateContacts);
profileRouter.put('/avatar', receiveAvatar, profileController.setAvatar);
profileRouter.delete('/avatar', profileController.removeAvatar);

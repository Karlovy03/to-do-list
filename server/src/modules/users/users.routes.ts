import { Router } from 'express';
import { requireRole } from '../../core/auth';
import { contactsController } from './contacts.controller';
import { usersController } from './users.controller';

export const usersRouter = Router();

// Список колег потрібен усім — для вибору виконавця і контролера
usersRouter.get('/', usersController.list);
// «Контакти» (ADR-0025): усім, хто увійшов; мобільний приховує серіалізатор за users.policy
usersRouter.get('/contacts', contactsController.list);
usersRouter.get('/:id/avatar', contactsController.avatar);
// права — у сервісі (сама людина або адміністратор)
usersRouter.delete('/:id/avatar', contactsController.removeAvatar);
usersRouter.post('/', requireRole('ADMIN'), usersController.create);
usersRouter.patch('/:id', requireRole('ADMIN'), usersController.update);

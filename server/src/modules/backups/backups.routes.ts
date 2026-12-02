import { Router } from 'express';
import { requireRole } from '../../core/auth';
import { backupsController as c } from './backups.controller';
import { receiveBackup } from './backups.upload';

/** Резервні копії — лише адміністратор (ADR-0028): директор, керівники й виконавці отримують 403 */
export const backupsRouter = Router();

backupsRouter.use(requireRole('ADMIN'));
backupsRouter.get('/', c.list);
backupsRouter.post('/', c.create);
backupsRouter.post('/upload', receiveBackup, c.upload);
backupsRouter.get('/:name/download', c.download);
backupsRouter.post('/:name/restore', c.restore);

import { Router } from 'express';
import { requireRole } from '../../core/auth';
import { auditController } from './audit.controller';

/** Журнал дій бачить лише адміністратор (ADR-0029): директор, керівники й виконавці отримують 403 */
export const auditRouter = Router();

auditRouter.use(requireRole('ADMIN'));
auditRouter.get('/', auditController.list);

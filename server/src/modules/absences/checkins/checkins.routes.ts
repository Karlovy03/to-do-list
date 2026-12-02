import { Router } from 'express';
import { requireRole } from '../../../core/auth';
import { checkInsController as c } from './checkins.controller';

/** Щоденна відмітка (ADR-0031): /api/checkins */
export const checkInsRouter = Router();

checkInsRouter.get('/me', c.mine);
checkInsRouter.put('/me', c.mark);
checkInsRouter.get('/workdays', c.workdays);
checkInsRouter.put('/workdays', requireRole('ADMIN'), c.saveWorkdays);
checkInsRouter.get('/', c.list);
checkInsRouter.put('/:userId/:day', c.correct);

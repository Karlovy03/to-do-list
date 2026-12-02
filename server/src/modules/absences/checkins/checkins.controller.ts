import type { Request, Response } from 'express';
import { badRequest, param } from '../../../core/http-error';
import { currentUser } from '../../../core/auth';
import { viewerOf } from '../../access';
import { correctSchema, dayParam, listCheckInsQuery, markSchema } from './checkins.schemas';
import { checkInsService as svc } from './checkins.service';
import { workdaysSchema } from './workdays';

const dayOf = (req: Request) => {
  const day = dayParam.safeParse(param(req, 'day'));
  if (!day.success) throw badRequest();
  return day.data;
};

export const checkInsController = {
  async mine(req: Request, res: Response) {
    res.set('Cache-Control', 'no-store').json(await svc.mine(currentUser(req)));
  },
  async mark(req: Request, res: Response) {
    res.json(await svc.mark(currentUser(req), markSchema.parse(req.body)));
  },
  async list(req: Request, res: Response) {
    res.json(await svc.list(await viewerOf(req), listCheckInsQuery.parse(req.query)));
  },
  async correct(req: Request, res: Response) {
    const mark = await svc.correct(await viewerOf(req), param(req, 'userId'), dayOf(req), correctSchema.parse(req.body));
    res.json({ checkIn: mark });
  },
  async workdays(_req: Request, res: Response) {
    res.json(await svc.workdays());
  },
  async saveWorkdays(req: Request, res: Response) {
    res.json(await svc.saveWorkdays(await viewerOf(req), workdaysSchema.parse(req.body)));
  },
};

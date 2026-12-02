import type { Request, Response } from 'express';
import { listAuditQuery } from './audit.schemas';
import { auditService } from './audit.service';

export const auditController = {
  async list(req: Request, res: Response) {
    res.json(await auditService.list(listAuditQuery.parse(req.query)));
  },
};

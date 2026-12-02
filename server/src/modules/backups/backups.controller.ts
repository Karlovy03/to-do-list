import type { Request, Response } from 'express';
import { currentUser } from '../../core/auth';
import { badRequest, param } from '../../core/http-error';
import { maintenance } from './backups.maintenance';
import { restoreBody } from './backups.schemas';
import { serializeAccepted, serializeBackup } from './backups.serializer';
import { backupsService } from './backups.service';

export const backupsController = {
  async list(_req: Request, res: Response) {
    res.json({ items: (await backupsService.list()).map(serializeBackup) });
  },
  async create(req: Request, res: Response) {
    res.status(201).json(serializeBackup(await backupsService.create('manual', currentUser(req).fullName)));
  },
  async download(req: Request, res: Response) {
    const name = param(req, 'name');
    res.download(await backupsService.fileOf(name), name, {
      headers: { 'Cache-Control': 'no-store' },
    });
  },
  async upload(req: Request, res: Response) {
    if (!req.file) throw badRequest('backup_file_required');
    res.status(201).json(serializeAccepted(await backupsService.accept(req.file.path)));
  },
  async restore(req: Request, res: Response) {
    restoreBody.parse(req.body);
    const result = await backupsService.restore(param(req, 'name'), currentUser(req).fullName);
    res.on('finish', maintenance.restart);
    res.json(result);
  },
};

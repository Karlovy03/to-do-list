import type { Request, Response } from 'express';
import contentDisposition from 'content-disposition';
import { param } from '../../core/http-error';
import { viewerOf } from '../access';
import { attendanceQuery, createAbsenceSchema, listAbsencesQuery, updateAbsenceSchema } from './absences.schemas';
import { serializeAbsence } from './absences.serializer';
import { absencesService as svc } from './absences.service';

export const absencesController = {
  async list(req: Request, res: Response) {
    const viewer = await viewerOf(req);
    res.json((await svc.list(listAbsencesQuery.parse(req.query))).map((a) => serializeAbsence(a, viewer)));
  },
  /** Ті самі рядки для друку або PDF у браузері */
  async attendanceDays(req: Request, res: Response) {
    res.set('Cache-Control', 'no-store').json({ days: await svc.attendancePrint(await viewerOf(req), attendanceQuery.parse(req.query)) });
  },
  async attendance(req: Request, res: Response) {
    const { file, name } = await svc.attendance(await viewerOf(req), attendanceQuery.parse(req.query));
    res
      .set({
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': contentDisposition(name),
        'Cache-Control': 'no-store',
      })
      .send(file);
  },
  async create(req: Request, res: Response) {
    const viewer = await viewerOf(req);
    res.status(201).json(serializeAbsence(await svc.create(viewer, createAbsenceSchema.parse(req.body)), viewer));
  },
  async update(req: Request, res: Response) {
    const viewer = await viewerOf(req);
    res.json(serializeAbsence(await svc.update(viewer, param(req, 'id'), updateAbsenceSchema.parse(req.body)), viewer));
  },
  async remove(req: Request, res: Response) {
    await svc.remove(await viewerOf(req), param(req, 'id'));
    res.status(204).end();
  },
  async end(req: Request, res: Response) {
    const viewer = await viewerOf(req);
    const a = await svc.end(viewer, param(req, 'id'));
    if (a) res.json(serializeAbsence(a, viewer));
    else res.status(204).end();
  },
};

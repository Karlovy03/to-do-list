import fs from 'node:fs/promises';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { badRequest, HttpError } from '../../core/http-error';
import { backupsStorage } from './backups.storage';

/** Копія бази стиснена й невелика; межа — із запасом на роки роботи. Приймаємо одразу на диск: пам'яті на сервері мало */
export const MAX_UPLOAD_MB = 500;

const parser = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      backupsStorage.ensure().then(
        () => cb(null, backupsStorage.tempDir()),
        (err: Error) => cb(err, ''),
      );
    },
  }),
  limits: { fileSize: MAX_UPLOAD_MB << 20, files: 1, fields: 0, parts: 1 },
}).single('file');

/** Тимчасовий файл прибирається, щойно відповідь завершилась; прийнятий уже перенесено — тоді це нічого не робить */
export const receiveBackup: RequestHandler = (req, res, next) => {
  parser(req, res, (err: unknown) => {
    const temp = req.file?.path;
    if (temp) res.on('close', () => void fs.rm(temp, { force: true }));
    if (!err) return next(req.file ? undefined : badRequest('backup_file_required'));
    if (err instanceof multer.MulterError)
      return next(err.code === 'LIMIT_FILE_SIZE' ? new HttpError(413, 'backup_too_large') : badRequest('backup_bad_upload'));
    next(err);
  });
};

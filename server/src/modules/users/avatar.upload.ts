import type { RequestHandler } from 'express';
import multer from 'multer';
import { badRequest, HttpError } from '../../core/http-error';
import { AVATAR_MAX_MB } from './avatar.image';

// Фото невелике — у пам'ять, не на диск; один файл і нічого більше
const parser = multer({ storage: multer.memoryStorage(), limits: { fileSize: AVATAR_MAX_MB << 20, files: 1, fields: 0, parts: 1 } }).single('file');

export const receiveAvatar: RequestHandler = (req, res, next) => {
  parser(req, res, (err: unknown) => {
    if (!err) return next(req.file ? undefined : badRequest('avatar_file_required'));
    if (err instanceof multer.MulterError) return next(err.code === 'LIMIT_FILE_SIZE' ? new HttpError(413, 'avatar_too_large') : badRequest('avatar_bad_upload'));
    next(err);
  });
};

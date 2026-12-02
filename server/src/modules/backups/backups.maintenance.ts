import type { RequestHandler } from 'express';
import { config } from '../../core/config';

/*
 * Поки базу відновлюють, решта запитів отримує 503: писати в базу, яку саме замінюють, не можна.
 * Знімає стан або невдале відновлення (база лишилась як була), або перезапуск процесу.
 */
let since: Date | null = null;

export const maintenance = {
  begin: () => {
    since = new Date();
  },
  end: () => {
    since = null;
  },
  active: () => since !== null,
  /** Після вдалого відновлення: Docker (restart: unless-stopped) підніме процес уже з новою базою */
  restart: () => {
    if (config.isProd) setTimeout(() => process.exit(0), 300);
    else {
      console.warn('[backups] restored; restart the dev server to drop in-memory caches');
      since = null;
    }
  },
};

export const maintenanceGuard: RequestHandler = (_req, res, next) => {
  if (!since) return next();
  res.setHeader('Retry-After', '30');
  res.status(503).json({ error: 'maintenance' });
};

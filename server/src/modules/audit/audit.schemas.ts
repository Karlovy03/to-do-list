import { z } from 'zod';

export const listAuditQuery = z.object({
  area: z.enum(['USERS', 'UNITS', 'SETTINGS', 'DIRECTORY', 'TASKS', 'EVENTS', 'ABSENCES', 'TEMPLATES', 'EXPORTS', 'BACKUPS']).optional(),
  q: z.string().trim().max(100).optional(),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

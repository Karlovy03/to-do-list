import type { z } from 'zod';
import { AUDIT_PAGE, auditRepository } from './audit.repository';
import type { listAuditQuery } from './audit.schemas';

export const auditService = {
  async list(query: z.infer<typeof listAuditQuery>) {
    const rows = await auditRepository.list({ area: query.area, q: query.q || undefined, offset: query.offset });
    return { items: rows.slice(0, AUDIT_PAGE), hasMore: rows.length > AUDIT_PAGE };
  },
};

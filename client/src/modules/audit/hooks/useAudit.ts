import { useOffsetPages } from '@/shared/hooks/useOffsetPages';
import { auditApi, auditKeys, type AuditFilter } from '../api/audit.api';

/** Журнал дій сторінками; під час набору в пошуку лишається попередній список */
export const useAudit = (f: AuditFilter) =>
  useOffsetPages({
    queryKey: auditKeys.list(f),
    fetchPage: (offset) => auditApi.list(f, offset),
    keepPrevious: true,
  });

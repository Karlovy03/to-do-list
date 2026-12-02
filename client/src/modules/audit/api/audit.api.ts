import { api } from '@/shared/api/client';
import type { Page } from '@/shared/api/types';

export type AuditArea = 'USERS' | 'UNITS' | 'SETTINGS' | 'DIRECTORY' | 'TASKS' | 'EVENTS' | 'ABSENCES' | 'TEMPLATES' | 'EXPORTS' | 'BACKUPS';
export const AUDIT_AREAS: AuditArea[] = ['USERS', 'UNITS', 'SETTINGS', 'DIRECTORY', 'TASKS', 'EVENTS', 'ABSENCES', 'TEMPLATES', 'EXPORTS', 'BACKUPS'];

export type AuditValue = string | number | boolean | number[] | string[] | null;
export interface AuditChange {
  field: string;
  from: AuditValue;
  to: AuditValue;
}

export interface AuditEntry {
  id: string;
  at: string;
  actorId: string | null;
  /** "" — дія системи */
  actorName: string;
  area: AuditArea;
  action: string;
  targetId: string | null;
  targetName: string;
  changes: AuditChange[];
}

export interface AuditFilter {
  area?: AuditArea;
  q: string;
}

export const auditKeys = {
  all: ['audit'] as const,
  list: (f: AuditFilter) => ['audit', f.area ?? 'all', f.q] as const,
};

export const auditApi = {
  list: (f: AuditFilter, offset: number) =>
    api<Page<AuditEntry>>('/audit', {
      query: { area: f.area, q: f.q || undefined, offset },
    }),
};

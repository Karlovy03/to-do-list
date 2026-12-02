-- Журнал дій: розділ «Резервні копії» — відновлення бази (ADR-0030)
ALTER TYPE "AuditArea" ADD VALUE IF NOT EXISTS 'BACKUPS';

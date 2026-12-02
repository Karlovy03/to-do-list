-- CreateEnum
CREATE TYPE "AuditArea" AS ENUM ('USERS', 'UNITS', 'SETTINGS', 'DIRECTORY', 'TASKS', 'EVENTS', 'ABSENCES', 'TEMPLATES', 'EXPORTS');

-- CreateTable
CREATE TABLE "AuditEntry" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "area" "AuditArea" NOT NULL,
    "action" TEXT NOT NULL,
    "targetId" TEXT,
    "targetName" TEXT NOT NULL DEFAULT '',
    "changes" JSONB NOT NULL,

    CONSTRAINT "AuditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditEntry_at_idx" ON "AuditEntry"("at");

-- CreateIndex
CREATE INDEX "AuditEntry_area_at_idx" ON "AuditEntry"("area", "at");


-- Журнал лише доповнюється (ADR-0028): ні застосунок, ні адміністратор не можуть змінити чи видалити запис.
-- Відновлення з копії не заважає: pg_dump --clean видаляє таблицю цілком (DROP TABLE), тригер на це не діє.
CREATE FUNCTION audit_entry_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditEntry is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AuditEntry_no_update_delete" BEFORE UPDATE OR DELETE ON "AuditEntry"
  FOR EACH ROW EXECUTE FUNCTION audit_entry_append_only();
CREATE TRIGGER "AuditEntry_no_truncate" BEFORE TRUNCATE ON "AuditEntry"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_entry_append_only();

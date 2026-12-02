-- Міграція повторювана: відновлення копії, зробленої до неї (напр. «перед міграцією»), не видаляє
-- журнал (pg_dump --clean видаляє лише те, що є в копії), а прибирає запис про цю міграцію — і
-- migrate deploy після відновлення проганяє її вдруге над наявною таблицею.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "AuditArea" AS ENUM ('USERS', 'UNITS', 'SETTINGS', 'DIRECTORY', 'TASKS', 'EVENTS', 'ABSENCES', 'TEMPLATES', 'EXPORTS');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "AuditEntry" (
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
CREATE INDEX IF NOT EXISTS "AuditEntry_at_idx" ON "AuditEntry"("at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditEntry_area_at_idx" ON "AuditEntry"("area", "at");


-- Журнал лише доповнюється (ADR-0029): ні застосунок, ні адміністратор не можуть змінити чи видалити запис.
-- Відновлення з копії не заважає: pg_dump --clean видаляє таблицю цілком (DROP TABLE), тригер на це не діє.
CREATE OR REPLACE FUNCTION audit_entry_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AuditEntry is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "AuditEntry_no_update_delete" ON "AuditEntry";
CREATE TRIGGER "AuditEntry_no_update_delete" BEFORE UPDATE OR DELETE ON "AuditEntry"
  FOR EACH ROW EXECUTE FUNCTION audit_entry_append_only();
DROP TRIGGER IF EXISTS "AuditEntry_no_truncate" ON "AuditEntry";
CREATE TRIGGER "AuditEntry_no_truncate" BEFORE TRUNCATE ON "AuditEntry"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_entry_append_only();

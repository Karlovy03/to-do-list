import { transaction } from '../../core/prisma';
import { auditRepository, type AuditInput } from '../audit';

/*
 * Журнал дій переживає відновлення (рішення власника 2026-12-02, ADR-0030). Журнал лише доповнюється (ADR-0029),
 * а відновлення замінює всю схему public. Тому перед заміною записи журналу відкладаються в окрему схему
 * kontrol_keep — у тій самій транзакції psql, що й відновлення, — а після міграцій повертаються ті, яких немає в копії.
 * Колонки відкладеної таблиці — прості типи: інакше DROP SCHEMA public CASCADE забрав би її разом із типом AuditArea.
 * Якщо повернення не вдалося, kontrol_keep лишається в базі, і наступне відновлення додасть до неї, а не затре.
 */

export const KEEP_JOURNAL = `DO $$ BEGIN
  IF to_regclass('public."AuditEntry"') IS NOT NULL THEN
    CREATE SCHEMA IF NOT EXISTS kontrol_keep;
    CREATE TABLE IF NOT EXISTS kontrol_keep.audit (id text PRIMARY KEY, at timestamp(3) NOT NULL, "actorId" text, "actorName" text NOT NULL,
      area text NOT NULL, action text NOT NULL, "targetId" text, "targetName" text NOT NULL, changes jsonb NOT NULL);
    INSERT INTO kontrol_keep.audit SELECT id, at, "actorId", "actorName", area::text, action, "targetId", "targetName", changes
      FROM public."AuditEntry" ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
`;

const MERGE_JOURNAL = `DO $$ BEGIN
  IF to_regclass('kontrol_keep.audit') IS NOT NULL THEN
    INSERT INTO public."AuditEntry" (id, at, "actorId", "actorName", area, action, "targetId", "targetName", changes)
      SELECT id, at, "actorId", "actorName", area::"AuditArea", action, "targetId", "targetName", changes FROM kontrol_keep.audit k
      WHERE NOT EXISTS (SELECT 1 FROM public."AuditEntry" e WHERE e.id = k.id);
    DROP SCHEMA kontrol_keep CASCADE;
  END IF;
END $$`;

export const backupsRepository = {
  /** Повертає відкладені записи журналу й дописує саме відновлення — разом або нічого */
  mergeJournal: (entry: AuditInput | null) =>
    transaction(async (db) => {
      await db.$executeRawUnsafe(MERGE_JOURNAL);
      if (entry) await auditRepository.add(entry, db);
    }),
};

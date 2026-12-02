import { describe, expect, it } from 'vitest';
import { RESTORE_PRELUDE } from './backups.dump';

describe('SQL перед дампом під час відновлення (ADR-0028, ADR-0030)', () => {
  it('спершу відкладає журнал дій, лише потім очищає схему', () => {
    const keep = RESTORE_PRELUDE.indexOf('INSERT INTO kontrol_keep.audit');
    const drop = RESTORE_PRELUDE.indexOf('DROP SCHEMA IF EXISTS public CASCADE');
    expect(keep).toBeGreaterThan(-1);
    expect(drop).toBeGreaterThan(keep);
  });

  it('відкладена таблиця не залежить від типів схеми public, інакше CASCADE забрав би її', () => {
    expect(RESTORE_PRELUDE).not.toMatch(/CREATE TABLE[^;]*"AuditArea"/);
    expect(RESTORE_PRELUDE).toContain('area::text');
  });
});

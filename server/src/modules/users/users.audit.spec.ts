import { describe, expect, it, vi } from 'vitest';
import type { User } from '@prisma/client';

const units = vi.hoisted(() => ({ findById: vi.fn(async (id: string) => ({ a: { name: 'Відділ аналітики' }, k: { name: 'Відділ контролю' } })[id] ?? null) }));
vi.mock('../units', () => ({ unitsRepository: units }));

const { userUpdatedEntry, userCreatedEntry } = await import('./users.audit');

const person = (over: Partial<User> = {}) =>
  ({ id: 'u1', login: 'bondar', fullName: 'Бондар Андрій', position: '', role: 'MEMBER', unitId: 'a', isActive: true, email: '', workPhone: '', mobilePhone: '', mobileVisibility: 'ALL', passwordHash: 'old-hash', ...over }) as User;
const admin = person({ id: 'adm', fullName: 'Коваленко Олександр', role: 'ADMIN' });

describe('обліковий запис у журналі дій', () => {
  it('роль і підрозділ — «було → стало», підрозділ назвою', async () => {
    const e = await userUpdatedEntry(admin, person(), { role: 'MANAGER', unitId: 'k' }, person({ role: 'MANAGER', unitId: 'k' }));
    expect(e).toMatchObject({ action: 'update', target: { id: 'u1', name: 'Бондар Андрій' } });
    expect(e!.changes).toEqual([
      { field: 'role', from: 'MEMBER', to: 'MANAGER' },
      { field: 'unit', from: 'Відділ аналітики', to: 'Відділ контролю' },
    ]);
  });

  it('пароль: лише факт, жодного значення — ні пароля, ні хешу', async () => {
    const e = await userUpdatedEntry(admin, person(), { password: 'Secret-123!' }, person({ passwordHash: 'new-hash' }));
    expect(e).toMatchObject({ action: 'password', changes: [{ field: 'password', from: null, to: null }] });
    const text = JSON.stringify(e);
    for (const secret of ['Secret-123!', 'old-hash', 'new-hash']) expect(text).not.toContain(secret);
  });

  it('вимкнення — окрема дія', async () => {
    const e = await userUpdatedEntry(admin, person(), { isActive: false }, person({ isActive: false }));
    expect(e).toMatchObject({ action: 'deactivate', changes: [{ field: 'isActive', from: true, to: false }] });
  });

  it('збереження без змін — запису немає', async () => {
    expect(await userUpdatedEntry(admin, person(), { fullName: 'Бондар Андрій' }, person())).toBeNull();
  });

  it('створення — значення без пароля й хешу', async () => {
    const e = await userCreatedEntry(admin, person());
    expect(e.changes.map((c) => c.field)).toEqual(['login', 'fullName', 'role', 'unit', 'isActive', 'mobileVisibility']);
    expect(JSON.stringify(e)).not.toContain('old-hash');
  });
});

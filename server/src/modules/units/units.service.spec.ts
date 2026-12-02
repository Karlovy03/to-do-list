import type { User } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const repo = vi.hoisted(() => ({ findById: vi.fn(), all: vi.fn(), update: vi.fn(), withTreeLock: vi.fn() }));
const cache = vi.hoisted(() => ({ unitTree: vi.fn(), invalidateUnitTree: vi.fn() }));
vi.mock('./units.repository', () => ({ unitsRepository: repo }));
vi.mock('./units.cache', () => cache);
vi.mock('../../core/prisma', async (orig) => ({ ...(await orig<typeof import('../../core/prisma')>()), transaction: (fn: (db: object) => unknown) => fn({}) }));
vi.mock('../audit', async (orig) => ({ ...(await orig<typeof import('../audit')>()), auditRepository: { add: vi.fn() } }));

const { unitsService } = await import('./units.service');
const { auditRepository } = await import('../audit');
const admin = { id: 'adm', fullName: 'Коваленко Олександр' } as User;

beforeEach(() => {
  vi.clearAllMocks();
  repo.findById.mockResolvedValue({ id: 'x', name: 'A1', parentId: 'a', staffCount: null, _count: { users: 0, children: 0 } });
  repo.withTreeLock.mockImplementation((fn: (db: object) => unknown) => fn({}));
  // застарілий кеш іншого процесу: «a1» ще не під «a»
  cache.unitTree.mockResolvedValue([{ id: 'a', name: 'A', parentId: null }, { id: 'a1', name: 'A1', parentId: null }]);
  repo.all.mockResolvedValue([{ id: 'a', name: 'A', parentId: null }, { id: 'a1', name: 'A1', parentId: 'a' }]);
});

describe('структура підрозділів', () => {
  it('цикл перевіряється за деревом з бази, а не з кешу, і під блокуванням', async () => {
    await expect(unitsService.update(admin, 'a', { parentId: 'a1' })).rejects.toMatchObject({ status: 400, code: 'unit_cycle' });
    expect(repo.withTreeLock).toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('переміщення без циклу зберігається і скидає кеш дерева', async () => {
    repo.update.mockResolvedValue({ id: 'a1', name: 'Сектор', parentId: null, staffCount: null });
    await unitsService.update(admin, 'a1', { parentId: null, name: 'Сектор' });
    expect(repo.update).toHaveBeenCalled();
    expect(cache.invalidateUnitTree).toHaveBeenCalled();
  });

  it('у журнал дій — назва й підпорядкування «було → стало», підрозділ-батько — назвою', async () => {
    repo.update.mockResolvedValue({ id: 'a1', name: 'Сектор', parentId: null, staffCount: null });
    await unitsService.update(admin, 'a1', { parentId: null, name: 'Сектор' });
    expect(auditRepository.add).toHaveBeenCalledWith(
      {
        actor: { id: 'adm', fullName: 'Коваленко Олександр' },
        area: 'UNITS',
        action: 'update',
        target: { id: 'a1', name: 'Сектор' },
        changes: [
          { field: 'name', from: 'A1', to: 'Сектор' },
          { field: 'parent', from: 'A', to: null },
        ],
      },
      {},
    );
  });

  it('цикл — відмова і жодного запису в журналі', async () => {
    await expect(unitsService.update(admin, 'a', { parentId: 'a1' })).rejects.toMatchObject({ code: 'unit_cycle' });
    expect(auditRepository.add).not.toHaveBeenCalled();
  });
});

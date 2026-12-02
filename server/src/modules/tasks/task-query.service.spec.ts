import { describe, expect, it, vi } from 'vitest';
import type { Viewer } from '../access';

const repo = vi.hoisted(() => ({ listAll: vi.fn().mockResolvedValue([]), list: vi.fn() }));
vi.mock('./task.repository', () => ({ taskRepository: repo, OPEN_STATUSES: ['NEW', 'IN_PROGRESS'], LIST_PAGE: 50 }));
vi.mock('./journal.repository', () => ({ journalRepository: {}, JOURNAL_PAGE: 50 }));

const { taskQueryService } = await import('./task-query.service');
const { listQuery } = await import('./task.schemas');

describe('довідка для наради', () => {
  it('лише відкриті контрольні в межах видимості — та сама умова, що й для списків', async () => {
    const exec = { id: 'exec', role: 'MEMBER', scope: new Set<string>() } as unknown as Viewer;
    await taskQueryService.report(exec);
    const where = repo.listAll.mock.calls[0][0];
    expect(where.AND[0]).toEqual({ OR: expect.arrayContaining([{ authorId: 'exec' }]) });
    expect(where.AND[1]).toEqual({ isControlled: true, status: { in: ['NEW', 'IN_PROGRESS'] } });
  });
});

describe('порції «Показати ще»', () => {
  const exec = { id: 'exec', role: 'MEMBER', scope: new Set<string>() } as unknown as Viewer;
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }));

  it('бере на один рядок більше за порцію, щоб знати, чи є ще', async () => {
    repo.list.mockResolvedValueOnce(rows(21));
    const r = await taskQueryService.list(exec, listQuery.parse({ limit: '20' }));
    expect(repo.list.mock.calls.at(-1)?.[3]).toBe(20);
    expect(r.rows).toHaveLength(20);
    expect(r.hasMore).toBe(true);
  });

  it('остання порція — без «Показати ще»', async () => {
    repo.list.mockResolvedValueOnce(rows(15));
    const r = await taskQueryService.list(exec, listQuery.parse({ limit: '15' }));
    expect(r.hasMore).toBe(false);
  });

  it('порція за замовчуванням 50, більше 50 чи менше 10 не приймається', () => {
    expect(listQuery.parse({}).limit).toBe(50);
    expect(listQuery.safeParse({ limit: '500' }).success).toBe(false);
    expect(listQuery.safeParse({ limit: '1' }).success).toBe(false);
  });
});

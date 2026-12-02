import { describe, expect, it, vi } from 'vitest';
import type { Viewer } from '../access';

const repo = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('./events.repository', () => ({ eventsRepository: repo, EVENT_PAGE: 50 }));

const { eventsQueryService } = await import('./events-query.service');
const { listEventsQuery } = await import('./events.schemas');

describe('порції «Показати ще» для заходів', () => {
  const viewer = { id: 'u1', role: 'MEMBER', scope: new Set<string>() } as unknown as Viewer;
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `e${i}` }));

  it('бере на один рядок більше за порцію, щоб знати, чи є ще', async () => {
    repo.list.mockResolvedValueOnce(rows(16));
    const r = await eventsQueryService.list(viewer, listEventsQuery.parse({ when: 'past', limit: '15' }));
    expect(repo.list.mock.calls.at(-1)?.[3]).toBe(15);
    expect(r.rows).toHaveLength(15);
    expect(r.hasMore).toBe(true);
  });

  it('минулі — від найсвіжіших, найближчі — від найраніших', async () => {
    repo.list.mockResolvedValue([]);
    await eventsQueryService.list(viewer, listEventsQuery.parse({ when: 'past' }));
    expect(repo.list.mock.calls.at(-1)?.[1]).toEqual({ startsAt: 'desc' });
    await eventsQueryService.list(viewer, listEventsQuery.parse({}));
    expect(repo.list.mock.calls.at(-1)?.[1]).toEqual({ startsAt: 'asc' });
  });

  it('порція за замовчуванням 50, більше 50 чи менше 10 не приймається', () => {
    expect(listEventsQuery.parse({}).limit).toBe(50);
    expect(listEventsQuery.safeParse({ limit: '500' }).success).toBe(false);
    expect(listEventsQuery.safeParse({ limit: '1' }).success).toBe(false);
  });
});

import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { authKeys } from '../api/auth.api';
import { endSession } from './endSession';

const flush = () => new Promise((r) => setTimeout(r, 10));

function signedIn() {
  const qc = new QueryClient();
  qc.setQueryData(authKeys.me, { id: 'u1' });
  qc.setQueryData(['tasks', 'mine'], [{ id: 't1' }]);
  const seen: unknown[] = [];
  const observer = new QueryObserver(qc, { queryKey: authKeys.me, queryFn: async () => ({ id: 'u1' }), staleTime: Infinity });
  observer.subscribe((r) => seen.push(r.data));
  return { qc, observer, seen };
}

describe('endSession', () => {
  it('змонтований спостерігач сесії одразу бачить, що людина вийшла', async () => {
    const { qc, observer, seen } = signedIn();
    endSession(qc);
    await flush();
    expect(seen).toContain(null);
    expect(observer.getCurrentResult().data).toBeNull();
  });

  it('дані попередньої людини не лишаються в кеші', () => {
    const { qc } = signedIn();
    endSession(qc);
    expect(qc.getQueryData(['tasks', 'mine'])).toBeUndefined();
    expect(qc.getQueryCache().getAll().map((q) => q.queryKey)).toEqual([authKeys.me]);
  });

  it('контроль: старий порядок (clear, потім null) лишав спостерігача зі старою людиною', async () => {
    const { qc, observer } = signedIn();
    qc.clear();
    qc.setQueryData(authKeys.me, null);
    await flush();
    expect(observer.getCurrentResult().data).toEqual({ id: 'u1' });
  });
});

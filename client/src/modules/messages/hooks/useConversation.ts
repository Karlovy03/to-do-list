import { useCallback, useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/shared/api/client';
import { openText, sealText } from '../crypto';
import { messageKeys, messagesApi, type MessageRow } from '../api/messages.api';
import { fillMissing, rotate } from '../lib/ops';
import { openEpochs, type Vault } from '../lib/vault';

export interface ShownMessage extends MessageRow {
  /** розшифрований текст; null — епоха закрита для цього пристрою (Figma 111) */
  text: string | null;
}

/** Розмова для показу: деталі, сторінки шифру і розшифрований текст — усе на пристрої (ADR-0036) */
export function useConversation(id: string, vault: Vault, meId: string) {
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: messageKeys.conversation(id), queryFn: () => messagesApi.get(id) });
  const pages = useInfiniteQuery({
    queryKey: messageKeys.page(id),
    queryFn: ({ pageParam }) => messagesApi.page(id, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.messages[last.messages.length - 1]?.createdAt : undefined),
  });
  const rows = useMemo(() => (pages.data?.pages ?? []).flatMap((p) => p.messages).reverse(), [pages.data]);

  const [epochs, setEpochs] = useState<{ open: Map<number, Uint8Array<ArrayBuffer>>; locked: Set<number> } | null>(null);
  const [plain, setPlain] = useState<Map<string, string | null>>(new Map());

  useEffect(() => {
    const d = detail.data;
    if (!d) return;
    let live = true;
    void openEpochs(vault, id, d.keys).then((e) => {
      if (!live) return;
      setEpochs(e);
      // хто отримав ключ пізніше — догортаємо, поки маємо ключ поточної епохи
      void fillMissing(d.conversation, d.missing, e.open.get(d.conversation.epoch));
    });
    return () => {
      live = false;
    };
  }, [detail.data, vault, id]);

  useEffect(() => {
    if (!epochs) return;
    let live = true;
    const todo = rows.filter((m) => m.kind === 'TEXT' && !plain.has(m.id));
    if (!todo.length) return;
    void Promise.all(
      todo.map(async (m): Promise<[string, string | null]> => {
        const key = epochs.open.get(m.epoch);
        if (!key) return [m.id, null];
        return [m.id, await openText(key, id, m.epoch, m.senderId, m).catch(() => null)];
      }),
    ).then((done) => live && setPlain((cur) => new Map([...cur, ...done])));
    return () => {
      live = false;
    };
  }, [rows, epochs, id, plain]);

  const messages: ShownMessage[] = useMemo(() => rows.map((m) => ({ ...m, text: m.kind === 'TEXT' ? (plain.get(m.id) ?? null) : null })), [rows, plain]);
  const decrypting = rows.some((m) => m.kind === 'TEXT' && !plain.has(m.id));

  const refresh = useCallback(() => qc.fetchQuery({ queryKey: messageKeys.conversation(id), queryFn: () => messagesApi.get(id), staleTime: 0 }), [qc, id]);

  /** Після зміни складу спершу нова епоха; якщо хтось випередив — перечитати й надіслати ще раз */
  const send = useCallback(
    async (text: string) => {
      for (let attempt = 0; ; attempt++) {
        let d = await refresh();
        if (d.conversation.needsRotation) {
          await rotate(d.conversation);
          d = await refresh();
        }
        const { open } = await openEpochs(vault, id, d.keys);
        const key = open.get(d.conversation.epoch);
        if (!key) throw new ApiError(409, 'no_epoch_key');
        const sealed = await sealText(key, id, d.conversation.epoch, meId, text);
        try {
          await messagesApi.send(id, { epoch: d.conversation.epoch, ...sealed });
          break;
        } catch (e) {
          const retry = e instanceof ApiError && (e.code === 'rotate_required' || e.code === 'epoch_stale') && attempt < 2;
          if (!retry) throw e;
        }
      }
      await Promise.all([qc.invalidateQueries({ queryKey: messageKeys.page(id) }), qc.invalidateQueries({ queryKey: messageKeys.list })]);
    },
    [refresh, vault, id, qc, meId],
  );

  return { detail, pages, messages, decrypting, locked: epochs?.locked ?? new Set<number>(), send };
}

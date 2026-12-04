import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/** Що з повідомлень відкрито шаром — в адресі (?chat=… чи ?msg=…), тож переживає оновлення сторінки і працює з push */
export type MessagesLayer = 'setup' | 'link' | 'security';

export function useChatNav() {
  const [sp, setSp] = useSearchParams();
  const chatId = sp.get('chat');
  const raw = sp.get('msg');
  const layer: MessagesLayer | null = raw === 'setup' || raw === 'link' || raw === 'security' ? raw : null;
  const set = useCallback(
    (patch: Record<string, string | null>) =>
      setSp(
        (cur) => {
          const next = new URLSearchParams(cur);
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          return next;
        },
        { replace: false },
      ),
    [setSp],
  );
  return {
    chatId,
    layer,
    openChat: useCallback((id: string) => set({ chat: id, msg: null }), [set]),
    openLayer: useCallback((l: MessagesLayer) => set({ msg: l, chat: null }), [set]),
    close: useCallback(() => set({ chat: null, msg: null }), [set]),
  };
}

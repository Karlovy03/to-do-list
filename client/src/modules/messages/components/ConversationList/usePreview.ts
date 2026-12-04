import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { openText } from '../../crypto';
import { messageKeys, messagesApi, type Conversation } from '../../api/messages.api';
import { useAccount } from '../../hooks/useAccount';
import { openEpochs } from '../../lib/vault';

/**
 * Останнє повідомлення під назвою розмови — розшифроване на пристрої. Ключі епох беремо з розмови один раз
 * (вони в кеші), тож відкритий список не ходить на сервер за кожним рядком щоразу.
 */
export function usePreview(c: Conversation, meId: string) {
  const account = useAccount();
  const qc = useQueryClient();
  const vault = account.data?.status === 'ready' ? account.data.vault : null;
  const [text, setText] = useState<string | null>(null);
  const last = c.last;

  useEffect(() => {
    if (!vault || !last) return;
    let live = true;
    void (async () => {
      const { keys } = await qc.fetchQuery({ queryKey: messageKeys.conversation(c.id), queryFn: () => messagesApi.get(c.id), staleTime: 60_000 });
      const { open } = await openEpochs(vault, c.id, keys);
      const key = open.get(last.epoch);
      const plain = key ? await openText(key, c.id, last.epoch, last.senderId, last).catch(() => null) : null;
      if (live) setText(plain ?? t('messages.panel.locked_preview'));
    })().catch(() => live && setText(t('messages.panel.encrypted_preview')));
    return () => {
      live = false;
    };
  }, [vault, c.id, last, qc]);

  if (!last) return '';
  const who = last.senderId === meId ? t('messages.panel.you') : c.kind === 'GROUP' ? shortName(c.members.find((m) => m.id === last.senderId)?.fullName ?? '') : '';
  const body = text ?? '…';
  return who ? `${who}: ${body}` : body;
}

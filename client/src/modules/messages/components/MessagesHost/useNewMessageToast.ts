import { useEffect, useRef } from 'react';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { useToast } from '@/shared/ui';
import { useConversations } from '../../hooks/useConversations';

/**
 * Нове повідомлення, поки «Контроль» відкритий (Figma 112, 115): короткий тост з іменем і «Відкрити»,
 * без тексту — його видно лише в розмові. Відкрита розмова і «без сповіщень» тосту не дають.
 */
export function useNewMessageToast(meId: string, openId: string | null, open: (id: string) => void) {
  const { data } = useConversations();
  const toast = useToast();
  const seen = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    if (!data) return;
    const prev = seen.current;
    seen.current = new Map(data.map((c) => [c.id, c.last?.id ?? '']));
    if (!prev) return;
    const fresh = data.find((c) => c.last && c.last.senderId !== meId && prev.get(c.id) !== c.last.id && c.id !== openId && !c.me.muted && c.unread > 0);
    if (!fresh?.last) return;
    const name = shortName(fresh.members.find((m) => m.id === fresh.last!.senderId)?.fullName ?? t('messages.chat.someone'));
    const text = fresh.kind === 'GROUP' ? t('messages.panel.toast_group', { title: fresh.title, name }) : t('messages.panel.toast', { name });
    toast(text, { icon: 'message', actionLabel: t('messages.panel.open'), onAction: () => open(fresh.id), duration: 6000 });
  }, [data, meId, openId, open, toast]);
}

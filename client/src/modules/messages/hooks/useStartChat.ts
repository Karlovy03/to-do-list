import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/shared/ui';
import { errorText } from '@/shared/api/errors';
import { messageKeys } from '../api/messages.api';
import { createConversation } from '../lib/ops';
import { useAccount } from './useAccount';
import { useChatNav } from './useChatNav';

/** «Написати» з картки колеги (Figma 106): та сама розмова двох; без ключа на пристрої — спершу його налаштувати */
export function useStartChat(meId: string) {
  const account = useAccount();
  const nav = useChatNav();
  const qc = useQueryClient();
  const toast = useToast();
  return async (personId: string) => {
    const status = account.data?.status;
    if (status !== 'ready') return nav.openLayer(status === 'link' ? 'link' : 'setup');
    try {
      const r = await createConversation(meId, [personId], '');
      await qc.invalidateQueries({ queryKey: messageKeys.list });
      nav.openChat(r.conversation.id);
    } catch (e) {
      toast(errorText(e), { icon: 'alert' });
    }
  };
}

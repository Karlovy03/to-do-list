import { useState } from 'react';
import { useAccount } from '../../hooks/useAccount';
import { useChatNav } from '../../hooks/useChatNav';
import { ApproveSheet } from '../ApproveSheet/ApproveSheet';
import { ConversationLayer } from '../ConversationLayer/ConversationLayer';
import { LinkLayer } from '../LinkLayer/LinkLayer';
import { SecurityLayer } from '../SecurityLayer/SecurityLayer';
import { SetupLayer } from '../SetupLayer/SetupLayer';
import { useNewMessageToast } from './useNewMessageToast';

/**
 * Усі шари повідомлень поверх будь-якого екрана (ADR-0036): розмова, перше відкриття, новий пристрій,
 * «Захищені повідомлення»; на підключеному пристрої — запит від нового. Що відкрито — в адресі.
 */
export function MessagesHost({ meId }: { meId: string }) {
  const account = useAccount();
  const nav = useChatNav();
  const [fresh, setFresh] = useState(false);
  const state = account.data;
  const vault = state?.status === 'ready' ? state.vault : null;
  useNewMessageToast(meId, nav.chatId, nav.openChat);

  if (!state) return null;
  // шар, якого цей стан не потребує, веде туди, де людина може продовжити
  const wanted = nav.chatId || nav.layer === 'security' ? (state.status === 'ready' ? 'ready' : state.status) : nav.layer;
  return (
    <>
      {vault && <ApproveSheet vault={vault} />}
      {vault && nav.chatId && <ConversationLayer key={nav.chatId} id={nav.chatId} meId={meId} vault={vault} onClose={nav.close} onRecovery={() => nav.openLayer('security')} />}
      {vault && nav.layer === 'security' && <SecurityLayer me={state.me} meId={meId} vault={vault} onClose={nav.close} />}
      {(wanted === 'setup' || fresh) && (
        <SetupLayer
          reset={fresh}
          onClose={nav.close}
          onDone={() => {
            setFresh(false);
            nav.close();
          }}
        />
      )}
      {wanted === 'link' && !fresh && state.status === 'link' && <LinkLayer onClose={nav.close} onDone={nav.close} onFresh={() => setFresh(true)} />}
    </>
  );
}

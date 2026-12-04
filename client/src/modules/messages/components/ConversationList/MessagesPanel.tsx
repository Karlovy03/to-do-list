import { useState } from 'react';
import { t } from '@/shared/lib/texts';
import { Button, Icon, Loading } from '@/shared/ui';
import { useAccount } from '../../hooks/useAccount';
import { useChatNav } from '../../hooks/useChatNav';
import { NewConversation } from '../NewConversation/NewConversation';
import { ConversationList } from './ConversationList';
import css from './ConversationList.module.css';

/** Вміст панелі: список розмов, а «Нова» перетворює ту саму панель на вибір людей (Figma 100 → 101) */
export function MessagesPanel({ meId, heading, onClose }: { meId: string; heading: boolean; onClose: () => void }) {
  const account = useAccount();
  const nav = useChatNav();
  const [mode, setMode] = useState<'list' | 'new'>('list');

  if (!account.data) return <Loading />;
  if (account.data.status !== 'ready') {
    const setup = account.data.status === 'setup';
    return (
      <div className={css.start}>
        <span className={css.startIcon}>
          <Icon name="lock" size={24} />
        </span>
        <h2 className={css.title}>{t(setup ? 'messages.panel.start_title' : 'messages.panel.link_title')}</h2>
        <p className={css.hint}>{t(setup ? 'messages.panel.start_hint' : 'messages.panel.link_hint')}</p>
        <Button variant="primary" onClick={() => (onClose(), nav.openLayer(setup ? 'setup' : 'link'))}>
          {t(setup ? 'messages.panel.start' : 'messages.panel.link')}
        </Button>
      </div>
    );
  }
  if (mode === 'new') return <NewConversation meId={meId} onCancel={() => setMode('list')} onOpen={(id) => (onClose(), nav.openChat(id))} />;
  return (
    <ConversationList
      meId={meId}
      heading={heading}
      onNew={() => setMode('new')}
      onOpen={(id) => (onClose(), nav.openChat(id))}
      onSecurity={() => (onClose(), nav.openLayer('security'))}
    />
  );
}

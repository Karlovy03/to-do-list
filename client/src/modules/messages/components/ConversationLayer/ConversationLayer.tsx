import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { Avatar, Button, ErrorState, Icon, LayerPanel, Loading } from '@/shared/ui';
import { errorText } from '@/shared/api/errors';
import { messageKeys, messagesApi } from '../../api/messages.api';
import { useConversation } from '../../hooks/useConversation';
import { peerOf, titleOf } from '../../lib/present';
import type { Vault } from '../../lib/vault';
import { Composer } from './Composer';
import { MembersPanel } from './MembersPanel';
import { MessageList } from './MessageList';
import css from './ConversationLayer.module.css';

interface Props {
  id: string;
  meId: string;
  vault: Vault;
  onClose: () => void;
  onRecovery: () => void;
}

/** Розмова шаром поверх поточного екрана (Figma 102, 102б, 104): список під нею лишається на місці */
export function ConversationLayer({ id, meId, vault, onClose, onRecovery }: Props) {
  const conv = useConversation(id, vault, meId);
  const qc = useQueryClient();
  const [members, setMembers] = useState(false);
  const c = conv.detail.data?.conversation;
  const lastId = conv.messages[conv.messages.length - 1]?.id;

  // відкрили чи прийшло нове, поки відкрито, — прочитано
  useEffect(() => {
    if (!c || !lastId || document.visibilityState !== 'visible') return;
    if (c.unread === 0 && new Date(c.me.lastReadAt) >= new Date(conv.messages[conv.messages.length - 1].createdAt)) return;
    void messagesApi.setState(id, { read: true }).then(() => qc.invalidateQueries({ queryKey: messageKeys.list }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, lastId, c?.unread]);

  const label = c ? titleOf(c, meId) : t('messages.panel.title');
  return (
    <LayerPanel label={label} onClose={onClose}>
      {conv.detail.isError ? (
        <ErrorState message={errorText(conv.detail.error)} onRetry={() => void conv.detail.refetch()} />
      ) : !c ? (
        <Loading />
      ) : (
        <div className={css.root}>
          <div className={css.main}>
            <header className={css.head}>
              {c.kind === 'GROUP' || !peerOf(c, meId) ? (
                <span className={css.groupIcon}>
                  <Icon name="users" size={22} />
                </span>
              ) : (
                <Avatar person={peerOf(c, meId)!} large />
              )}
              <div className={css.who}>
                <h2 className={css.title}>{label}</h2>
                <p className={css.meta}>{metaOf(c, meId)}</p>
              </div>
              <div className={css.tools}>
                <Button size="s" variant="glass" icon="bell" onClick={() => void toggleMute(id, !c.me.muted).then(() => conv.detail.refetch())}>
                  {c.me.muted ? t('messages.chat.unmute') : t('messages.chat.mute')}
                </Button>
                {c.kind === 'GROUP' && (
                  <Button size="s" variant={members ? 'sky' : 'glass'} icon="users" onClick={() => setMembers((v) => !v)}>
                    {t('messages.chat.members')}
                  </Button>
                )}
              </div>
            </header>
            <MessageList c={c} meId={meId} conv={conv} onRecovery={onRecovery} />
            <Composer onSend={conv.send} compact={members} />
          </div>
          {members && c.kind === 'GROUP' && <MembersPanel c={c} meId={meId} onLeft={onClose} />}
        </div>
      )}
    </LayerPanel>
  );
}

const toggleMute = (id: string, muted: boolean) => messagesApi.setState(id, { muted });

function metaOf(c: NonNullable<ReturnType<typeof useConversation>['detail']['data']>['conversation'], meId: string) {
  if (c.kind === 'DIRECT') return peerOf(c, meId)?.position ?? '';
  const author = c.members.find((m) => m.id === c.createdById);
  const name = author ? shortName(author.fullName) : t('messages.chat.someone');
  return t(c.createdById === meId ? 'messages.chat.group_meta_you' : 'messages.chat.group_meta', { n: c.members.length, name });
}

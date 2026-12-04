import { useMemo, useState } from 'react';
import { t } from '@/shared/lib/texts';
import { Avatar, Button, Empty, Icon, SearchField } from '@/shared/ui';
import type { Conversation } from '../../api/messages.api';
import { useConversations } from '../../hooks/useConversations';
import { listStamp, peerOf, titleOf, unreadLabel } from '../../lib/present';
import { usePreview } from './usePreview';
import css from './ConversationList.module.css';

interface Props {
  meId: string;
  heading: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onSecurity: () => void;
}

/** Список розмов (Figma 100, 103): нові згори, непрочитане — жирним із лічильником */
export function ConversationList({ meId, heading, onNew, onOpen, onSecurity }: Props) {
  const { data = [], unread } = useConversations();
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return data;
    return data.filter((c) => titleOf(c, meId).toLowerCase().includes(needle) || c.members.some((m) => m.fullName.toLowerCase().includes(needle)));
  }, [data, q, meId]);

  return (
    <div className={css.panel}>
      {heading && (
        <div className={css.head}>
          <h2 className={css.title}>{t('messages.panel.title')}</h2>
          {unread > 0 && <span className={css.count}>{unreadLabel(unread)}</span>}
        </div>
      )}
      <div className={css.tools}>
        <SearchField value={q} onChange={setQ} placeholder={t('messages.panel.search')} />
        <Button variant="sky" size="s" icon="plus" onClick={onNew}>
          {t('messages.panel.new')}
        </Button>
      </div>
      <div className={css.scroll}>
        {data.length === 0 ? (
          <Empty icon="message" title={t('messages.panel.empty')} hint={t('messages.panel.empty_hint')} />
        ) : shown.length === 0 ? (
          <Empty icon="search" title={t('messages.panel.not_found')} />
        ) : (
          shown.map((c) => <Row key={c.id} c={c} meId={meId} onOpen={onOpen} />)
        )}
      </div>
      <button type="button" className={css.e2e} onClick={onSecurity}>
        <Icon name="lock" size={16} />
        <span>{t('messages.panel.e2e')}</span>
        <span className={css.link}>{t('messages.panel.security')}</span>
      </button>
    </div>
  );
}

function Row({ c, meId, onOpen }: { c: Conversation; meId: string; onOpen: (id: string) => void }) {
  const preview = usePreview(c, meId);
  const peer = peerOf(c, meId);
  const title = titleOf(c, meId);
  return (
    <button type="button" className={c.unread ? `${css.row} ${css.unread}` : css.row} onClick={() => onOpen(c.id)}>
      {c.kind === 'GROUP' || !peer ? (
        <span className={css.groupIcon}>
          <Icon name="users" size={20} />
        </span>
      ) : (
        <Avatar person={peer} />
      )}
      <span className={css.body}>
        <span className={css.name}>
          {title}
          {c.kind === 'GROUP' && <span className={css.meta}> · {c.members.length}</span>}
        </span>
        <span className={css.preview}>{preview}</span>
      </span>
      <span className={css.side}>
        <span className={css.time}>{listStamp(c.lastMessageAt)}</span>
        {c.unread > 0 && <span className={c.me.muted ? `${css.badge} ${css.mutedBadge}` : css.badge}>{c.unread > 99 ? '99+' : c.unread}</span>}
      </span>
    </button>
  );
}

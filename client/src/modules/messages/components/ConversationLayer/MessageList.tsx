import { Fragment, useEffect, useRef } from 'react';
import { formatDate, formatTime } from '@/shared/lib/time';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { Avatar, Button, Icon } from '@/shared/ui';
import type { Conversation } from '../../api/messages.api';
import type { useConversation } from '../../hooks/useConversation';
import { dayLabel, readMark, systemLine } from '../../lib/present';
import css from './ConversationLayer.module.css';

interface Props {
  c: Conversation;
  meId: string;
  conv: ReturnType<typeof useConversation>;
  onRecovery: () => void;
}

/** Стрічка повідомлень: дні, бульбашки, службові рядки; закриті епохи — одна спокійна примітка (Figma 111) */
export function MessageList({ c, meId, conv, onRecovery }: Props) {
  const end = useRef<HTMLDivElement>(null);
  const last = conv.messages[conv.messages.length - 1]?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [last]);

  const nameOf = (id: string) => c.members.find((m) => m.id === id)?.fullName ?? t('messages.chat.someone');
  const lockedRows = conv.messages.filter((m) => m.kind === 'TEXT' && conv.locked.has(m.epoch));
  const firstOpen = conv.messages.find((m) => m.kind === 'TEXT' && !conv.locked.has(m.epoch));
  const peer = c.members.find((m) => m.id !== meId);
  let prevDay = '';

  return (
    <div className={css.scroll}>
      <p className={css.e2e}>
        <Icon name="lock" size={16} />
        {c.kind === 'DIRECT' ? t('messages.chat.e2e_direct', { name: shortName(peer?.fullName ?? '') }) : t('messages.chat.e2e_group')}
      </p>
      {conv.pages.hasNextPage && (
        <Button size="s" className={css.earlier} onClick={() => void conv.pages.fetchNextPage()} disabled={conv.pages.isFetchingNextPage}>
          {t('messages.chat.earlier')}
        </Button>
      )}
      {lockedRows.length > 0 && (
        <div className={css.locked}>
          <strong>{t('messages.chat.locked_title', { date: formatDate(firstOpen?.createdAt ?? new Date()) })}</strong>
          <p>{t('messages.chat.locked_text')}</p>
          <Button size="s" onClick={onRecovery}>
            {t('messages.chat.locked_action')}
          </Button>
        </div>
      )}
      {conv.messages.map((m) => {
        if (m.kind === 'TEXT' && conv.locked.has(m.epoch)) return null;
        const day = dayLabel(m.createdAt);
        const showDay = day !== prevDay;
        prevDay = day;
        const mine = m.senderId === meId;
        return (
          <Fragment key={m.id}>
            {showDay && <p className={css.day}>{day}</p>}
            {m.kind !== 'TEXT' ? (
              <p className={css.system}>
                {systemLine(m, meId, nameOf)} · {formatTime(m.createdAt)}
              </p>
            ) : (
              <div className={mine ? `${css.line} ${css.mine}` : css.line}>
                {!mine && c.kind === 'GROUP' && <Avatar person={{ id: m.senderId, fullName: nameOf(m.senderId) }} />}
                <div className={css.bubble}>
                  {!mine && c.kind === 'GROUP' && <span className={css.author}>{shortName(nameOf(m.senderId))}</span>}
                  <span className={css.text}>{m.text ?? t('messages.chat.decrypting')}</span>
                  <span className={css.stamp}>{[formatTime(m.createdAt), mine ? readMark(c, m, meId) : ''].filter(Boolean).join(' · ')}</span>
                </div>
              </div>
            )}
          </Fragment>
        );
      })}
      <div ref={end} />
    </div>
  );
}

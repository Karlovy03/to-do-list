import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { IconButton, Popover, Sheet } from '@/shared/ui';
import { useConversations } from '../../hooks/useConversations';
import { MessagesPanel } from '../ConversationList/MessagesPanel';
import css from './MessagesButton.module.css';

/**
 * Кнопка повідомлень поруч із дзвіночком (Figma 100, 103): на комп'ютері панель росте з кнопки,
 * на телефоні — шторка. Окремого розділу в меню немає.
 */
export function MessagesButton({ meId }: { meId: string }) {
  const { unread } = useConversations();
  const wc = useWindowClass();
  const phone = wc === 'xs' || wc === 'sm';
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const { pathname, search } = useLocation();
  // відкрили розмову чи перейшли деінде — панель своє зробила
  useEffect(() => setOpen(false), [pathname, search]);

  const label = unread ? `${t('messages.panel.button')}: ${unread}` : t('messages.panel.button');
  const close = () => setOpen(false);
  return (
    <span ref={anchor} className={css.wrap}>
      <IconButton icon="message" tone="sunken" label={label} aria-expanded={open} className={open ? css.on : undefined} onClick={() => setOpen((v) => !v)} />
      {unread > 0 && (
        <span key={unread} className={css.badge} aria-hidden="true">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
      {open &&
        (phone ? (
          <Sheet title={t('messages.panel.title')} onClose={close}>
            <MessagesPanel meId={meId} heading={false} onClose={close} />
          </Sheet>
        ) : (
          <Popover anchor={anchor} width={440} grow onClose={close}>
            <MessagesPanel meId={meId} heading onClose={close} />
          </Popover>
        ))}
    </span>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { IconButton, Popover, Sheet } from '@/shared/ui';
import { useUnread } from '../../hooks/useFeed';
import { FeedList } from '../FeedList/FeedList';
import css from './Bell.module.css';

/**
 * Дзвіночок у шапці замість окремої сторінки сповіщень (Figma 92–99, кадри Д, ADR-0035).
 * На комп'ютері панель росте з кнопки, на телефоні — шторка знизу. Перехід до завдання її закриває.
 */
export function Bell() {
  const unread = useUnread();
  const wc = useWindowClass();
  const phone = wc === 'xs' || wc === 'sm';
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);

  const label = unread ? `${t('notifications.list.bell')}: ${unread}` : t('notifications.list.bell');
  return (
    <span ref={anchor} className={css.bell}>
      <IconButton icon="bell" tone="sunken" label={label} aria-expanded={open} className={open ? css.on : undefined} onClick={() => setOpen((v) => !v)} />
      {/* новий key — лічильник ледь «підстрибує» (120 мс), без звуку й тосту */}
      {unread > 0 && (
        <span key={unread} className={css.badge} aria-hidden="true">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
      {open &&
        (phone ? (
          <Sheet title={t('notifications.list.title')} onClose={() => setOpen(false)}>
            <FeedList heading={false} />
          </Sheet>
        ) : (
          <Popover anchor={anchor} width={440} grow onClose={() => setOpen(false)}>
            <FeedList heading />
          </Popover>
        ))}
    </span>
  );
}

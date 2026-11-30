import { t } from '@/shared/lib/texts';
import { Avatar, IconButton } from '@/shared/ui';
import type { Contact } from '../../api/contacts.api';
import { call, callNumber } from '../../lib/actions';
import css from './ContactRow.module.css';

/** Рядок на телефоні й Fold (Figma 58): службовий, поруч — мобільний, якщо людина його вказала й він мені видимий */
export function ContactRow({ c, onOpen }: { c: Contact; onOpen: () => void }) {
  const phone = c.workPhone || t('shared.contacts.not_set');
  const mobile = c.mobilePhone ? ` · ${t('contacts.page.mobile_short', { phone: c.mobilePhone })}` : '';
  const number = callNumber(c);
  return (
    <div className={css.row}>
      <button type="button" className={css.main} onClick={onOpen}>
        <Avatar person={c} large />
        <span className={css.text}>
          <b>{c.fullName}</b>
          {c.position && <span>{c.position}</span>}
          <small className={c.workPhone ? undefined : css.empty}>{phone}{mobile}</small>
        </span>
      </button>
      {number && <IconButton icon="call" tone="sunken" label={`${t('contacts.card.call')}: ${c.fullName}`} onClick={() => call(number)} />}
    </div>
  );
}

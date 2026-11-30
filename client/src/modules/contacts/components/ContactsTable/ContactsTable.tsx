import { t } from '@/shared/lib/texts';
import { Avatar, IconButton } from '@/shared/ui';
import type { Contact } from '../../api/contacts.api';
import { call, callNumber, write } from '../../lib/actions';
import type { ContactGroupData } from '../../lib/contacts';
import { ContactGroup } from '../ContactGroup/ContactGroup';
import css from './ContactsTable.module.css';

const value = (v: string | null) => v || t('shared.contacts.hidden');

function Row({ c, onOpen }: { c: Contact; onOpen: () => void }) {
  const number = callNumber(c);
  return (
    <div className={css.row}>
      <button type="button" className={css.person} onClick={onOpen}>
        <Avatar person={c} large />
        <span className={css.who}>
          <b>{c.fullName}</b>
          {c.position && <small>{c.position}</small>}
        </span>
      </button>
      <span className={c.workPhone ? css.cell : `${css.cell} ${css.empty}`}>{c.workPhone || t('shared.contacts.not_set')}</span>
      <span className={c.mobilePhone ? css.cell : `${css.cell} ${css.empty}`}>{value(c.mobilePhone)}</span>
      <span className={c.email ? css.cell : `${css.cell} ${css.empty}`}>{value(c.email)}</span>
      <span className={css.actions}>
        {number && <IconButton icon="call" tone="sunken" label={`${t('contacts.card.call')}: ${c.fullName}`} onClick={() => call(number)} />}
        {c.email && <IconButton icon="mail" tone="sunken" label={`${t('contacts.card.write')}: ${c.fullName}`} onClick={() => write(c.email)} />}
      </span>
    </div>
  );
}

/** Комп'ютер (Figma 60): таблиця з колонками; рядок відкриває картку колеги */
export function ContactsTable({ groups, onOpen }: { groups: ContactGroupData[]; onOpen: (c: Contact) => void }) {
  return (
    <div className={css.table}>
      <div className={css.head} aria-hidden>
        <span>{t('contacts.page.col_person')}</span>
        <span>{t('contacts.page.col_work')}</span>
        <span>{t('contacts.page.col_mobile')}</span>
        <span>{t('contacts.page.col_email')}</span>
        <span />
      </div>
      {groups.map((g) => (
        <ContactGroup key={g.unitId ?? '-'} name={g.name} count={g.people.length}>
          {g.people.map((c) => <Row key={c.id} c={c} onOpen={() => onOpen(c)} />)}
        </ContactGroup>
      ))}
    </div>
  );
}

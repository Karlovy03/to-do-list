import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSession } from '@/modules/auth';
import { errorText } from '@/shared/api/errors';
import { useUnits } from '@/shared/api/people';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { pluralForm } from '@/shared/lib/plural';
import { t } from '@/shared/lib/texts';
import { Chip, Chips, Empty, ErrorState, Loading, PageHeader, SearchField } from '@/shared/ui';
import type { Contact } from '../../api/contacts.api';
import { ContactGroup } from '../../components/ContactGroup/ContactGroup';
import { ContactRow } from '../../components/ContactRow/ContactRow';
import { ContactSheet } from '../../components/ContactSheet/ContactSheet';
import { ContactsTable } from '../../components/ContactsTable/ContactsTable';
import { useContacts } from '../../hooks/useContacts';
import { groupByUnit, matches } from '../../lib/contacts';
import { readContacts, writeContacts, type ContactsParams } from '../../lib/params';
import css from './ContactsPage.module.css';

const TYPING_PAUSE_MS = 300;
/** Flip 320×350: пошук і перші три (як «Шаблони», Figma 48) */
const FLIP_LIMIT = 3;
const count = (key: 'people' | 'units', n: number) => t(`contacts.page.${key}_${pluralForm(n)}`, { n });

/** «Контакти» (Figma 58–60, ADR-0025): усі активні колеги за підрозділами; картка — вкладена адреса …/p/:userId */
export function ContactsPage() {
  const { me } = useSession();
  const wc = useWindowClass();
  const navigate = useNavigate();
  const { userId } = useParams();
  const [sp, setSp] = useSearchParams();
  const params = readContacts(sp);
  const [text, setText] = useState(params.q);
  const list = useContacts();
  const units = useUnits();

  const set = (next: Partial<ContactsParams>) => setSp(writeContacts({ ...params, ...next }), { replace: true });
  useEffect(() => {
    const q = text.replace(/\s+/g, ' ').trim();
    if (q === params.q) return;
    const timer = setTimeout(() => set({ q }), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
    // чекаємо лише на текст людини
  }, [text]);

  const all = list.data ?? [];
  const found = all.filter((c) => (!params.mine || (me?.unitId && c.unitId === me.unitId)) && matches(c, params.q));
  const groups = groupByUnit(found, units.data ?? [], t('contacts.page.no_unit'));
  const open = userId ? all.find((c) => c.id === userId) : undefined;
  const qs = sp.toString();
  const go = (c: Contact | null) => navigate({ pathname: c ? `/contacts/p/${c.id}` : '/contacts', search: qs ? `?${qs}` : '' });
  const flip = wc === 'xs';
  const unitCount = new Set(all.map((c) => c.unitId).filter(Boolean)).size;

  return (
    <div className={css.page}>
      <PageHeader eyebrow={flip || !list.data ? undefined : t('contacts.page.eyebrow', { people: count('people', all.length), units: count('units', unitCount) })} title={t('contacts.page.title')} />
      <div className={wc === 'lg' ? `${css.bar} ${css.wide}` : css.bar}>
        <SearchField value={text} onChange={setText} placeholder={t('contacts.page.search')} />
        {!flip && me?.unitId && (
          <Chips>
            <Chip on={!params.mine} onClick={() => set({ mine: false })}>{t('contacts.page.all')}</Chip>
            <Chip on={params.mine} onClick={() => set({ mine: true })}>{t('contacts.page.mine')}</Chip>
          </Chips>
        )}
      </div>
      {list.isLoading ? (
        <Loading />
      ) : list.error ? (
        <ErrorState message={errorText(list.error)} onRetry={() => void list.refetch()} />
      ) : found.length === 0 ? (
        all.length ? <Empty icon="search" title={t('contacts.page.nothing')} hint={t('contacts.page.nothing_hint')} /> : <Empty icon="contacts" title={t('contacts.page.empty')} />
      ) : wc === 'lg' ? (
        <ContactsTable groups={groups} onOpen={go} />
      ) : flip ? (
        <section className={css.list}>
          {found.slice(0, FLIP_LIMIT).map((c) => <ContactRow key={c.id} c={c} onOpen={() => go(c)} />)}
          {found.length > FLIP_LIMIT && <p className={css.more}>{t('contacts.page.more', { n: found.length - FLIP_LIMIT })}</p>}
        </section>
      ) : (
        <section className={css.list}>
          {groups.map((g) => (
            <ContactGroup key={g.unitId ?? '-'} name={g.name} count={g.people.length}>
              {g.people.map((c) => <ContactRow key={c.id} c={c} onOpen={() => go(c)} />)}
            </ContactGroup>
          ))}
        </section>
      )}
      {open && <ContactSheet key={open.id} c={open} onClose={() => go(null)} />}
    </div>
  );
}

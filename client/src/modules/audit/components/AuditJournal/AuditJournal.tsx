import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { errorText } from '@/shared/api/errors';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { Chip, Chips, Empty, ErrorState, Loading, LoadMore, SearchField } from '@/shared/ui';
import { AUDIT_AREAS, type AuditArea } from '../../api/audit.api';
import { useAudit } from '../../hooks/useAudit';
import { groupByDay } from '../../lib/format';
import { AuditEntry } from '../AuditEntry/AuditEntry';
import css from './AuditJournal.module.css';

const SEARCH_DELAY_MS = 300;
const readArea = (v: string | null): AuditArea | undefined => AUDIT_AREAS.find((a) => a === v);

/** «Журнал дій» (Figma 61, 62): фільтр за розділом і пошук — в адресі, записи по днях */
export function AuditJournal() {
  const [sp, setSp] = useSearchParams();
  const area = readArea(sp.get('area'));
  const q = sp.get('q') ?? '';
  const [text, setText] = useState(q);
  const list = useAudit({ area, q });
  const wc = useWindowClass();

  const setParam = (key: string, value: string | undefined) =>
    setSp(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  useEffect(() => {
    if (text.trim() === q) return;
    const id = setTimeout(() => setParam('q', text.trim() || undefined), SEARCH_DELAY_MS);
    return () => clearTimeout(id);
    // setParam змінюється з кожним рендером; чекаємо лише на текст і поточний q
  }, [text, q]);

  const body = () => {
    if (list.isPending) return <Loading />;
    if (list.isError) return <ErrorState message={errorText(list.error)} onRetry={() => void list.refetch()} />;
    if (!list.items.length)
      return area || q ? (
        <Empty icon="search" title={t('audit.page.nothing_found')} />
      ) : (
        <Empty title={t('audit.page.nothing')} hint={t('audit.page.nothing_hint')} />
      );
    return (
      <>
        {groupByDay(list.items).map((g) => (
          <section key={g.key} className={css.day}>
            <h3 className={css.dayTitle}>{g.title}</h3>
            {g.items.map((e) => (
              <AuditEntry key={e.id} entry={e} />
            ))}
          </section>
        ))}
        {list.hasMore && <LoadMore onClick={list.loadMore} busy={list.loadingMore} />}
      </>
    );
  };

  const phone = wc === 'sm' || wc === 'xs';
  const bar = (
    <div className={css.bar} role="group" aria-label={t('audit.page.areas_label')}>
      <div className={css.areas}>
        <Chips>
          <Chip on={!area} onClick={() => setParam('area', undefined)}>
            {t('audit.areas.all')}
          </Chip>
          {AUDIT_AREAS.map((a) => (
            <Chip key={a} on={area === a} onClick={() => setParam('area', a)}>
              {t(`audit.areas.${a}`)}
            </Chip>
          ))}
        </Chips>
      </div>
      <div className={css.search}>
        <SearchField value={text} onChange={setText} placeholder={t(phone ? 'audit.page.search_short' : 'audit.page.search')} />
      </div>
    </div>
  );

  // на телефоні розділи стоять над карткою (Figma 62), на комп'ютері — у ній (Figma 61)
  return phone ? (
    <div className={css.wrap}>
      {bar}
      <section className={css.card}>{body()}</section>
    </div>
  ) : (
    <section className={css.card}>
      {bar}
      {body()}
    </section>
  );
}

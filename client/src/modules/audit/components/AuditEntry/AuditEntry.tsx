import { t } from '@/shared/lib/texts';
import { shortName } from '@/shared/lib/names';
import { formatTime } from '@/shared/lib/time';
import { Avatar } from '@/shared/ui';
import type { AuditChange, AuditEntry as Entry } from '../../api/audit.api';
import { actionText, actorText, fieldText, isPasswordRow, targetText, valueText } from '../../lib/format';
import css from './AuditEntry.module.css';

/** Рядок «поле: було → стало»; створення — лише «стало», видалення й вивантаження — одне значення; пароль — лише факт */
function Change({ entry, c }: { entry: Entry; c: AuditChange }) {
  const single = entry.action === 'create' || entry.action === 'delete' || entry.area === 'EXPORTS' || entry.area === 'BACKUPS';
  const was = (!single || c.from !== null) && <span className={`${css.value} ${css.was}`}>{valueText(entry.area, c.field, c.from)}</span>;
  const now = (!single || c.to !== null) && <span className={`${css.value} ${css.now}`}>{valueText(entry.area, c.field, c.to)}</span>;
  return (
    <li className={css.change}>
      <span className={css.field}>{fieldText(entry.area, c.field)}</span>
      <span className={css.values}>
        {isPasswordRow(c) ? (
          <span className={`${css.value} ${css.fact}`}>{t('audit.values.password_changed')}</span>
        ) : (
          <>
            {was}
            {was && now && (
              <span className={css.arrow} aria-hidden>
                →
              </span>
            )}
            {now}
          </>
        )}
      </span>
    </li>
  );
}

/** Запис журналу (Figma 61, 62): час, хто, що і над ким, під ним — зміни; на телефоні час і хто — коротким рядком зверху */
export function AuditEntry({ entry }: { entry: Entry }) {
  const actor = actorText(entry);
  const target = targetText(entry);
  return (
    <article className={css.entry}>
      <time className={css.time} dateTime={entry.at}>
        {formatTime(entry.at)}
      </time>
      <span className={css.avatar}>
        <Avatar person={{ fullName: actor }} large />
      </span>
      <div className={css.body}>
        <p className={css.meta}>
          <span>{formatTime(entry.at)}</span>
          <span className={css.metaActor}>{shortName(actor)}</span>
        </p>
        <p className={css.head}>
          <span className={css.actor}>{actor}</span> <span className={css.action}>{actionText(entry)}</span>
          {target && (
            <>
              <span className={css.dot}> · </span>
              <span className={css.target}>{target}</span>
            </>
          )}
        </p>
        {entry.changes.length > 0 && (
          <ul className={css.changes}>
            {entry.changes.map((c) => (
              <Change key={c.field} entry={entry} c={c} />
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

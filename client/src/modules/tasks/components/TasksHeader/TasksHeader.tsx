import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Role, Summary } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { formatLongDate } from '@/shared/lib/time';
import { Icon, PageHeader, Segmented } from '@/shared/ui';
import type { Scope } from '../../api/tasks.api';
import { scopePath } from '../../lib/paths';
import css from './TasksHeader.module.css';


interface Props {
  scope: Scope;
  role: Role;
  summary?: Summary;
  archive?: boolean;
  today?: ReactNode;
}

/**
 * Дата й заголовок, відмітка «Сьогодні», один перемикач розділів і вхід в «Архів» (Figma 92, 94).
 * Окремих капсул-фільтрів і великої картки «На контролі» більше немає: вони дублювали перемикач.
 */
export function TasksHeader({ scope, role, summary, archive, today }: Props) {
  const navigate = useNavigate();
  const scopes: Scope[] = role === 'MEMBER' ? ['mine', 'controlled', 'authored'] : ['mine', 'controlled', 'authored', 'all'];
  const count = (s: Scope) => (archive ? undefined : s === 'mine' ? summary?.mine : s === 'controlled' ? summary?.controlled : undefined);
  const eyebrow = archive ? (
    <Link to={scopePath(scope)} className={css.back}>
      <Icon name="back" size={16} />
      {t(`tasks.list.title_${scope}`)}
    </Link>
  ) : (
    formatLongDate(new Date())
  );

  return (
    <header className={css.header}>
      <PageHeader eyebrow={eyebrow} title={archive ? t('tasks.list.archive_title') : t(`tasks.list.title_${scope}`)} />
      {today}
      <div className={css.bar}>
        <Segmented<Scope>
          label={t('tasks.list.tabs_label')}
          value={scope}
          onChange={(s) => navigate(scopePath(s, archive))}
          options={scopes.map((s) => ({ value: s, label: t(`tasks.list.tab_${s}`), count: count(s) }))}
        />
        {!archive && (
          <Link to={scopePath(scope, true)} className={css.archive}>
            <Icon name="archive" size={18} />
            {t('tasks.list.archive')}
          </Link>
        )}
      </div>
    </header>
  );
}

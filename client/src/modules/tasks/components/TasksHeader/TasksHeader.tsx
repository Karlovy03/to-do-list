import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Role, Summary } from '@/shared/api/types';
import { t } from '@/shared/lib/texts';
import { formatLongDate } from '@/shared/lib/time';
import type { ListView } from '@/shared/hooks/useListView';
import { ArchiveLink, BackLink, PageHeader, Segmented, ViewSwitch } from '@/shared/ui';
import type { Scope } from '../../api/tasks.api';
import { scopePath } from '../../lib/paths';
import css from './TasksHeader.module.css';

interface Props {
  scope: Scope;
  role: Role;
  summary?: Summary;
  archive?: boolean;
  today?: ReactNode;
  view: ListView;
  onView: (v: ListView) => void;
}

/**
 * Дата й заголовок, відмітка «Сьогодні», один перемикач розділів, «картки / таблиця» і вхід в «Архів» (Figma 92–94).
 * Окремих капсул-фільтрів і великої картки «На контролі» більше немає: вони дублювали перемикач.
 */
export function TasksHeader({ scope, role, summary, archive, today, view, onView }: Props) {
  const navigate = useNavigate();
  const scopes: Scope[] = role === 'MEMBER' ? ['mine', 'controlled', 'authored'] : ['mine', 'controlled', 'authored', 'all'];
  const count = (s: Scope) => (archive ? undefined : s === 'mine' ? summary?.mine : s === 'controlled' ? summary?.controlled : undefined);
  const eyebrow = archive ? (
    <BackLink to={scopePath(scope)} label={t(`tasks.list.title_${scope}`)} />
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
        <div className={css.right}>
          <ViewSwitch value={view} onChange={onView} />
          {!archive && <ArchiveLink to={scopePath(scope, true)} label={t('tasks.list.archive')} />}
        </div>
      </div>
    </header>
  );
}

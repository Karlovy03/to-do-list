import { Link } from 'react-router-dom';
import { t } from '@/shared/lib/texts';
import { Icon } from '@/shared/ui';
import css from './TasksHeader.module.css';

/** Телефон: вхід в «Архів» унизу списку, під «Показати ще» (Figma 98) */
export function ArchiveLink({ to }: { to: string }) {
  return (
    <Link to={to} className={css.archiveBottom}>
      <Icon name="archive" size={16} />
      {t('tasks.list.archive_more')}
    </Link>
  );
}

import { Link } from 'react-router-dom';
import { Icon } from '../Icon';
import css from './ArchiveLink.module.css';

interface Props {
  to: string;
  label: string;
}

/** Вхід в «Архів» поруч із перемикачем; на телефоні ховається — там він унизу списку (Figma 92, 98) */
export function ArchiveLink({ to, label }: Props) {
  return (
    <Link to={to} className={css.archive}>
      <Icon name="archive" size={18} />
      {label}
    </Link>
  );
}

/** Телефон: вхід в «Архів» унизу списку, під «Показати ще» (Figma 98) */
export function ArchiveLinkBottom({ to, label }: Props) {
  return (
    <Link to={to} className={css.bottom}>
      <Icon name="archive" size={16} />
      {label}
    </Link>
  );
}

/** З «Архіву» назад до робочого списку — у надзаголовку сторінки (Figma 94) */
export function BackLink({ to, label }: Props) {
  return (
    <Link to={to} className={css.back}>
      <Icon name="back" size={16} />
      {label}
    </Link>
  );
}

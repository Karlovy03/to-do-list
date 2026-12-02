import { t } from '../../lib/texts';
import css from './ListSkeleton.module.css';

interface Props {
  grid?: boolean;
  count?: number;
  /** нижчі картки — заходи */
  low?: boolean;
}

/**
 * Поки список їде: картки показані формою тих самих розмірів, тож коли дані приходять, нічого не стрибає
 * (Figma кадри Е). Проявляється із затримкою — швидка відповідь не блимає скелетоном.
 */
export function ListSkeleton({ grid, count = 4, low }: Props) {
  const cls = [css.list, grid && css.grid, low && css.low].filter(Boolean).join(' ');
  return (
    <div className={cls} role="status" aria-label={t('shared.ui.loading')}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={css.card} aria-hidden="true">
          <span className={css.line} />
          <span className={`${css.line} ${css.short}`} />
          <span className={css.chip} />
        </div>
      ))}
    </div>
  );
}

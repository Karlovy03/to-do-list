import { t } from '@/shared/lib/texts';
import css from './TaskSkeleton.module.css';

/**
 * Поки список їде: картки показані формою тих самих розмірів, тож коли дані приходять, нічого не стрибає
 * (Figma кадри Е). Проявляється із затримкою — швидка відповідь не блимає скелетоном.
 */
export function TaskSkeleton({ grid, count = 4 }: { grid?: boolean; count?: number }) {
  return (
    <div className={grid ? `${css.list} ${css.grid}` : css.list} role="status" aria-label={t('shared.ui.loading')}>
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

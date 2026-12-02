import { t } from '../../lib/texts';
import { Button } from '../Button';
import css from './LoadMore.module.css';

/** «Показати ще» під списком, що приходить порціями; step — скільки додасться (Figma 92: «Показати ще 20») */
export function LoadMore({ onClick, busy, step }: { onClick: () => void; busy?: boolean; step?: number }) {
  return (
    <div className={css.root} data-print="hide">
      <Button variant="outline" size="m" disabled={busy} onClick={onClick}>
        {busy ? t('shared.ui.loading') : step ? t('shared.ui.load_more_n', { n: step }) : t('shared.ui.load_more')}
      </Button>
    </div>
  );
}

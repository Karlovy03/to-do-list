import type { ListView } from '../../hooks/useListView';
import { t } from '../../lib/texts';
import { Icon } from '../Icon';
import css from './ViewSwitch.module.css';

const OPTIONS: { value: ListView; icon: 'grid' | 'list' }[] = [
  { value: 'cards', icon: 'grid' },
  { value: 'table', icon: 'list' },
];

/** «Картки / таблиця» — дві іконки поруч із «Архівом» (Figma 93, 96) */
export function ViewSwitch({ value, onChange }: { value: ListView; onChange: (v: ListView) => void }) {
  return (
    <div className={css.root} role="radiogroup" aria-label={t('shared.ui.view_label')}>
      {OPTIONS.map((o) => {
        const label = t(`shared.ui.view_${o.value}`);
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            aria-label={label}
            data-tip={label}
            className={o.value === value ? css.on : undefined}
            onClick={() => onChange(o.value)}
          >
            <Icon name={o.icon} size={18} />
          </button>
        );
      })}
    </div>
  );
}

import { Input } from '../Field';
import { Icon } from '../Icon';
import css from './SearchField.module.css';

/** Поле пошуку (Figma 42–43, 58): лупа в полі; Escape очищає */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (q: string) => void; placeholder: string }) {
  return (
    <div className={css.wrap}>
      <span className={css.icon} aria-hidden>
        <Icon name="search" size={20} />
      </span>
      <Input
        type="search"
        className={css.input}
        value={value}
        maxLength={100}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !value) return;
          // перший Escape очищає пошук, а не закриває аркуш чи сторінку
          e.stopPropagation();
          onChange('');
        }}
      />
    </div>
  );
}

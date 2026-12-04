import css from './ApproveSheet.module.css';

/** Три числа великими — їх порівнюють очима на двох екранах (Figma 108, 109) */
export function SafetyNumbers({ numbers }: { numbers: [number, number, number] }) {
  return (
    <div className={css.numbers} aria-live="polite">
      {numbers.map((n, i) => (
        <span key={i} className={css.number}>
          {n}
        </span>
      ))}
    </div>
  );
}

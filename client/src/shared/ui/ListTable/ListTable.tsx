import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import css from './ListTable.module.css';

export interface TableColumn {
  label: string;
  /** ширина колонки, напр. '14rem'; без неї — решта місця */
  width?: string;
  /** на телефоні колонка ховається */
  wide?: boolean;
}

/**
 * Таблиця одного розділу списку (Figma 93, 96): біла картка, шапка з підписами, рядки-посилання.
 * Клітинки з wide-колонок позначаються `data-wide` — на телефоні вони ховаються; `data-phone` — навпаки,
 * видно лише на телефоні (термін чи стан під назвою, щоб рядок не ширшав за екран).
 */
export function ListTable({ label, columns, children }: { label: string; columns: TableColumn[]; children: ReactNode }) {
  return (
    <div className={css.card}>
      <table className={css.table} aria-label={label}>
        <colgroup>
          {columns.map((c, i) => (
            <col key={i} style={c.width ? ({ '--w': c.width } as CSSProperties) : undefined} data-wide={c.wide || undefined} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={i} scope="col" data-wide={c.wide || undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

/** Рядок: увесь клікабельний через RowLink усередині; вибраний — з синьою рисою ліворуч */
export function ListRow({ selected, muted, children }: { selected?: boolean; muted?: boolean; children: ReactNode }) {
  return <tr className={[css.row, selected && css.selected, muted && css.muted].filter(Boolean).join(' ')}>{children}</tr>;
}

/** Посилання рядка: розтягнуте на весь рядок, тож клік будь-де відкриває картку */
export function RowLink({ to, selected, keepScroll, children }: { to: string; selected?: boolean; keepScroll?: boolean; children: ReactNode }) {
  return (
    <Link to={to} preventScrollReset={keepScroll} className={css.link} aria-current={selected ? 'true' : undefined}>
      {children}
    </Link>
  );
}

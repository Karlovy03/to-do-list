import type { ReactNode } from 'react';
import { useHeaderTools } from './HeaderTools';
import css from './PageHeader.module.css';

/** Великий заголовок екрана з рядком над ним (дата, ім'я, «2 нових»); дії — праворуч, інструменти оболонки — у кутку */
export function PageHeader({ eyebrow, title, actions }: { eyebrow?: ReactNode; title: string; actions?: ReactNode }) {
  const tools = useHeaderTools();
  return (
    <header className={tools ? `${css.header} ${css.withTools}` : css.header}>
      <div className={css.titles}>
        {eyebrow && <p className={css.eyebrow}>{eyebrow}</p>}
        <h1 className={css.title}>{title}</h1>
      </div>
      {tools && <div className={css.tools}>{tools}</div>}
      {actions && <div className={css.actions}>{actions}</div>}
    </header>
  );
}

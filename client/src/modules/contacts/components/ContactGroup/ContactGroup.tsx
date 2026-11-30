import type { ReactNode } from 'react';
import css from './ContactGroup.module.css';

/** Підрозділ і скільки в ньому людей (Figma 58, 60) */
export function ContactGroup({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  return (
    <section className={css.group} aria-label={name}>
      <h2 className={css.title}>
        {name} <span>{count}</span>
      </h2>
      {children}
    </section>
  );
}

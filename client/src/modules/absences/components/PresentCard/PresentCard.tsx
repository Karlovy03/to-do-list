import { useState } from 'react';
import type { Person } from '@/shared/api/types';
import { shortName } from '@/shared/lib/names';
import { t } from '@/shared/lib/texts';
import { formatTime } from '@/shared/lib/time';
import css from './PresentCard.module.css';

/** «В строю 12» чи «На роботі 9» з часом відмітки (Figma 71): кілька прізвищ і «та ще N»; «Показати всіх» розгортає повний список */
export function PresentCard({ people, first, times }: { people: Person[]; first: number; times?: Map<string, string | null> }) {
  const label = (p: Person) => {
    const at = times?.get(p.id);
    return at ? `${shortName(p.fullName)} ${formatTime(at)}` : shortName(p.fullName);
  };
  const [all, setAll] = useState(false);
  const shown = all ? people : people.slice(0, first);
  const rest = people.length - shown.length;
  if (people.length === 0) return null;
  return (
    <div className={css.card}>
      <p className={css.names}>
        {shown.map(label).join(times ? ' · ' : ', ')}
        {rest > 0 && ` ${t('absences.strength.and_more', { n: rest })}`}
      </p>
      {people.length > first && (
        <button type="button" className={css.more} aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t('absences.strength.collapse') : t('absences.strength.show_all', { n: people.length })}
        </button>
      )}
    </div>
  );
}

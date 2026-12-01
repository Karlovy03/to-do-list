import type { ReactNode } from 'react';
import type { Unit } from '@/shared/api/types';
import { dayText } from '@/shared/lib/days';
import { t } from '@/shared/lib/texts';
import { formatAsOf } from '@/shared/lib/time';
import { BrandMark } from '@/shared/ui';
import { returnDay } from '../../lib/absence';
import { byUnit, presentByUnit, type Strength } from '../../lib/strength';
import css from './StrengthPrint.module.css';

interface Props {
  strength: Strength;
  units: Unit[];
  unitName: string;
  sub: boolean;
  day: string;
  now: Date;
}

const COLS = ['n', 'unit', 'name', 'position', 'back'] as const;
const p = (key: string, vars?: Record<string, string | number>) => t(`absences.print.${key}`, vars);

/**
 * «Особовий склад» (Figma 64): лише на папері. Причина відсутності не друкується — лише дата, з якої людина
 * на службі: аркуш роздають на нараді, а вид відсутності — особисті дані (рішення власника, ADR-0020).
 */
export function StrengthPrint({ strength: s, units, unitName, sub, day, now }: Props) {
  const absent = byUnit(s.absent, units).flatMap((g) => g.items.map((x) => ({ ...x, unit: g.unit.name })));
  const present = presentByUnit(s.present, units);
  return (
    <section className={css.sheet} data-print="only">
      <header className={css.top}>
        <BrandMark size={36} label={t('shared.ui.brand')} />
        <div className={css.brand}>
          <b>{p('brand')}</b>
          <span>{p('brand_sub')}</span>
        </div>
        <span className={css.formed}>{p('formed', { date: formatAsOf(now, true) })}</span>
      </header>

      <div className={css.head}>
        <h1>{p('title')}</h1>
        <p className={css.on}>{p('on', { date: `${dayText(day)} ${day.slice(0, 4)}` })}</p>
        <p className={css.unitLine}>{sub ? p('unit_sub', { unit: unitName }) : unitName}</p>
      </div>

      <div className={css.tiles}>
        <Tile n={s.total} label={p('listed')} />
        <Tile n={s.present.length} label={p('present')} accent />
        <Tile n={s.absent.length} label={p('absent')} />
      </div>

      <Part title={p('absent')} n={s.absent.length}>
        {absent.length === 0 ? (
          <p className={css.empty}>{p('none_absent')}</p>
        ) : (
          <table className={css.table}>
            <thead>
              <tr>{COLS.map((c) => <th key={c} scope="col">{p(`col_${c}`)}</th>)}</tr>
            </thead>
            <tbody>
              {absent.map(({ person, absence, unit }, i) => (
                <tr key={absence.id}>
                  <td>{i + 1}</td>
                  <td>{unit}</td>
                  <td className={css.name}>{person.fullName}</td>
                  <td>{person.position}</td>
                  <td>{dayText(returnDay(absence))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Part>

      <Part title={p('present')} n={s.present.length}>
        <dl className={css.present}>
          {present.map((g) => (
            <div key={g.unit.id}>
              <dt>{g.unit.name}</dt>
              <dd>{g.people.map((x) => x.fullName).join(', ')}</dd>
            </div>
          ))}
        </dl>
      </Part>

      <p className={css.note}>{p('note')}</p>

      <div className={css.signs}>
        {(['position', 'signature', 'name'] as const).map((k) => <span key={k}>{p(`sign_${k}`)}</span>)}
      </div>
      <footer className={css.foot}>{p('footer')}</footer>
    </section>
  );
}

function Tile({ n, label, accent }: { n: number; label: string; accent?: boolean }) {
  return (
    <div className={accent ? `${css.tile} ${css.accent}` : css.tile}>
      <b>{n}</b>
      <span>{label}</span>
    </div>
  );
}

function Part({ title, n, children }: { title: string; n: number; children: ReactNode }) {
  return (
    <section className={css.part}>
      <h2>
        {title} <span className={css.count}>{n}</span>
      </h2>
      {children}
    </section>
  );
}

import { t } from '@/shared/lib/texts';
import type { AttendanceDay } from '../../api/absences.api';
import { dotted } from '../../lib/report';
import css from './AttendancePrint.module.css';

const KINDS = [0, 1, 2, 3, 4, 5] as const;
const f = (key: string, vars?: Record<string, string | number>) => t(`absences.report.form_${key}`, vars);

/**
 * Довідка про вихід на роботу на папері — та сама форма, що й у файлі Excel (ADR-0026): аркуш на кожен день,
 * причини й прізвища є, приміток немає — їх дописують руками.
 */
export function AttendancePrint({ days }: { days: AttendanceDay[] }) {
  return (
    <div data-print="only">
      {days.map(({ day, rows }) => (
        <section key={day} className={css.sheet}>
          <h1 className={css.title}>{f('title')}</h1>
          <p className={css.title}>{f('subtitle', { date: dotted(day) })}</p>
          <table className={css.form}>
            <colgroup>
              <col className={css.unitCol} />
              <col span={3} className={css.numCol} />
              <col className={css.numCol} />
              <col span={6} />
            </colgroup>
            <thead>
              <tr>
                <th rowSpan={2}>{f('unit')}</th>
                <th rowSpan={2}>{f('staff')}</th>
                <th rowSpan={2}>{f('listed')}</th>
                <th rowSpan={2}>{f('present')}</th>
                <th colSpan={7}>{f('absent')}</th>
              </tr>
              <tr>
                <th className={css.rotated}><span>{f('total')}</span></th>
                {KINDS.map((i) => (
                  <th key={i} className={css.rotated}><span>{f(`col_${i}`)}</span></th>
                ))}
              </tr>
            </thead>
            {rows.map((row) => {
              const absent = row.columns.reduce((n, c) => n + c.count, 0);
              return (
                <tbody key={row.unitName} className={css.unit}>
                  <tr>
                    <th scope="row">{row.unitName}</th>
                    <td>{row.staff ?? ''}</td>
                    <td>{row.listed}</td>
                    <td className={css.formula}>{row.listed - absent}</td>
                    <td rowSpan={2} className={css.formula}>{absent}</td>
                    {row.columns.map((c, i) => <td key={i}>{c.count}</td>)}
                  </tr>
                  <tr className={css.names}>
                    <th colSpan={4}>
                      {f('names')} <i>{f('names_note')}</i>
                    </th>
                    {row.columns.map((c, i) => <td key={i}>{c.names.join(', ')}</td>)}
                  </tr>
                </tbody>
              );
            })}
          </table>
        </section>
      ))}
    </div>
  );
}

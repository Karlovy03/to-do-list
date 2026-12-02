import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { addDays } from '@/shared/lib/days';
import { pluralForm } from '@/shared/lib/plural';
import { t } from '@/shared/lib/texts';
import { Button, DatePicker, FormError, Icon, Segmented } from '@/shared/ui';
import type { AttendanceQuery } from '../../api/absences.api';
import { downloadAttendance } from '../../lib/download';
import { dotted, MAX_REPORT_DAYS, spanDays } from '../../lib/report';
import css from './ReportMenu.module.css';

/** Довідку подають і за минулі дні — до року назад */
const BACK_DAYS = 366;

type Mode = AttendanceQuery['mode'];

interface Props {
  unitId: string;
  unitName: string;
  today: string;
  /** у спливному вікні — свій заголовок; в аркуші заголовок дає сам аркуш */
  withTitle: boolean;
  onPdf: (q: AttendanceQuery) => Promise<void>;
  onPersonnel: () => void;
  /** хто не відмітився в обраний на «В строю» день (ADR-0031): у довідці вони будуть «на робочому місці» */
  unmarked?: { day: string; names: string[] };
  onFix: () => void;
}


/** «Довідка про вихід на роботу» (Figma 61–63): період, загальна чи за підрозділами, Excel або PDF */
export function ReportMenu({ unitId, unitName, today, withTitle, onPdf, onPersonnel, unmarked, onFix }: Props) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [mode, setMode] = useState<Mode>('total');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const n = spanDays(from, to);
  const tooLong = n > MAX_REPORT_DAYS;
  const q: AttendanceQuery = { from, to, unitId, mode };
  const warn = unmarked && unmarked.names.length > 0 && from <= unmarked.day && unmarked.day <= to ? unmarked.names : null;
  const pickFrom = (day: string) => {
    setFrom(day);
    if (to < day) setTo(day);
  };
  const pdf = () => {
    setBusy(true);
    setError(null);
    onPdf(q)
      .catch((e: unknown) => setError(errorText(e)))
      .finally(() => setBusy(false));
  };

  return (
    <div className={withTitle ? css.menu : `${css.menu} ${css.bare}`}>
      <div className={css.head}>
        {withTitle && <h2 className={css.title}>{t('absences.report.title')}</h2>}
        <p className={css.unit}>{unitName}</p>
      </div>

      <fieldset className={css.group}>
        <legend className={css.legend}>{t('absences.report.period')}</legend>
        <div className={css.days}>
          <div className={css.day}>
            <span className={css.dayLabel}>{t('absences.report.from')}</span>
            <DatePicker label={t('absences.report.from')} value={from} min={addDays(today, -BACK_DAYS)} format={dotted} onChange={pickFrom} />
          </div>
          <div className={css.day}>
            <span className={css.dayLabel}>{t('absences.report.to')}</span>
            <DatePicker label={t('absences.report.to')} value={to} min={from} format={dotted} onChange={setTo} />
          </div>
        </div>
        <p className={tooLong ? `${css.hint} ${css.bad}` : css.hint} role={tooLong ? 'alert' : undefined}>
          {tooLong
            ? t('absences.report.too_long', { max: MAX_REPORT_DAYS })
            : n === 1
              ? t('absences.report.one_day')
              : t('absences.report.many_days', { n, days: t(`absences.report.day_${pluralForm(n)}`) })}
        </p>
      </fieldset>

      <div className={css.group}>
        <span className={css.legend}>{t('absences.report.format')}</span>
        <Segmented<Mode>
          label={t('absences.report.format')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'total', label: t('absences.report.total') },
            { value: 'split', label: t('absences.report.split') },
          ]}
        />
        <p className={css.hint}>{t(`absences.report.${mode}_hint`)}</p>
      </div>

      {warn && (
        <div className={css.warn} role="status">
          <b className={css.warnTitle}>
            <Icon name="alert" size={18} />
            {t('absences.report.unmarked', { n: warn.length })}
          </b>
          <p>{t('absences.report.unmarked_body', { names: warn.join(', ') })}</p>
          <button type="button" className={css.warnLink} onClick={onFix}>{t('absences.report.unmarked_fix')}</button>
        </div>
      )}
      {error && <FormError>{error}</FormError>}
      <div className={css.actions}>
        <Button variant="primary" size="l" icon="excel" disabled={tooLong} onClick={() => downloadAttendance(q)}>
          {t('absences.report.excel')}
        </Button>
        <Button variant="outline" size="l" icon="doc" disabled={tooLong || busy} onClick={pdf}>
          {t('absences.report.pdf')}
        </Button>
      </div>

      <button type="button" className={css.personnel} onClick={onPersonnel}>
        <Icon name="printer" size={18} />
        {t('absences.report.personnel')}
      </button>
    </div>
  );
}

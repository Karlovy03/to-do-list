import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { useWorkdays, workdaysApi, workdaysKey, type Workdays } from '@/shared/api/workdays';
import { weekdayNames } from '@/shared/lib/calendar';
import { addDays, dayText, todayKey, weekday } from '@/shared/lib/days';
import { t } from '@/shared/lib/texts';
import { Button, Card, DatePicker, ErrorState, IconButton, Loading, useToast } from '@/shared/ui';
import { useSave } from '../../hooks/useAdmin';
import css from './WorkdaysCard.module.css';

/** Старіші винятки вже не потрібні навіть довідці (вона — до року назад) */
const KEEP_DAYS = 400;

/** Робочі дні для щоденної відмітки: пн–пт, плюс винятки адміністратора (ADR-0031) */
export function WorkdaysCard() {
  const q = useWorkdays();
  const save = useSave(workdaysApi.save, [workdaysKey, ['checkins']]);
  const toast = useToast();
  const [day, setDay] = useState(todayKey());
  if (q.isLoading) return <Loading />;
  if (!q.data) return <ErrorState message={errorText(q.error)} onRetry={() => void q.refetch()} />;
  const w = q.data;
  const since = addDays(todayKey(), -KEEP_DAYS);
  const write = (next: Workdays) =>
    save.mutate({ on: next.on.filter((d) => d >= since), off: next.off.filter((d) => d >= since) }, { onError: (err) => toast(errorText(err)) });
  // вихідний стає робочим, будній — неробочим
  const weekend = weekday(day) >= 5;
  const listed = w.on.includes(day) || w.off.includes(day);
  const add = () => write(weekend ? { ...w, on: [...w.on, day] } : { ...w, off: [...w.off, day] });
  const remove = (d: string) => write({ on: w.on.filter((x) => x !== d), off: w.off.filter((x) => x !== d) });
  const list = (title: string, days: string[]) => (
    <div className={css.group}>
      <h3 className={css.title}>{title}</h3>
      {days.length === 0 && <p className={css.hint}>{t('admin.workdays.none')}</p>}
      {days.map((d) => (
        <div key={d} className={css.row}>
          <span>{dayText(d)}, {weekdayNames()[weekday(d)]}</span>
          <IconButton icon="x" label={t('admin.workdays.remove')} disabled={save.isPending} onClick={() => remove(d)} />
        </div>
      ))}
    </div>
  );
  return (
    <Card title={t('admin.workdays.title')}>
      <p className={css.hint}>{t('admin.workdays.hint')}</p>
      <div className={css.add}>
        <DatePicker label={t('admin.workdays.day')} value={day} onChange={setDay} />
        <Button disabled={listed || save.isPending} onClick={add}>{t(weekend ? 'admin.workdays.add_on' : 'admin.workdays.add_off')}</Button>
      </div>
      {list(t('admin.workdays.on'), w.on)}
      {list(t('admin.workdays.off'), w.off)}
    </Card>
  );
}

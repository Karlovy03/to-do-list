import { useRef, useState } from 'react';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { t } from '@/shared/lib/texts';
import { IconButton, Popover, Sheet } from '@/shared/ui';
import type { AttendanceDay, AttendanceQuery } from '../../api/absences.api';
import { ReportMenu } from '../ReportMenu/ReportMenu';
import css from './ReportButton.module.css';

interface Props {
  unitId: string;
  unitName: string;
  today: string;
  load: (q: AttendanceQuery) => Promise<AttendanceDay[]>;
  print: (days: AttendanceDay[]) => void;
  unmarked?: { day: string; names: string[] };
}

const POPOVER_WIDTH = 388;

/** Іконка таблиці в шапці «В строю» (Figma 61–63): на комп'ютері й Fold — спливне вікно, на телефоні — аркуш */
export function ReportButton({ unitId, unitName, today, load, print, unmarked }: Props) {
  const wc = useWindowClass();
  const anchor = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const menu = (withTitle: boolean) => (
    <ReportMenu
      unitId={unitId}
      unitName={unitName}
      today={today}
      withTitle={withTitle}
      unmarked={unmarked}
      onFix={close}
      onPdf={async (q) => {
        const days = await load(q);
        // вікно зачиняється разом із появою паперу: інакше воно потрапило б на аркуш
        close();
        print(days);
      }}
      onPersonnel={() => {
        close();
        // папір «Особового складу» вже на сторінці — друкуємо, щойно вікно зникне
        requestAnimationFrame(() => window.print());
      }}
    />
  );
  return (
    <>
      <span ref={anchor} className={css.anchor}>
        <IconButton icon="excel" label={t('absences.report.open')} className={css.button} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)} />
      </span>
      {open &&
        (wc === 'md' || wc === 'lg' ? (
          <Popover anchor={anchor} onClose={close} width={POPOVER_WIDTH}>
            {menu(true)}
          </Popover>
        ) : (
          <Sheet title={t('absences.report.title')} onClose={close}>
            {menu(false)}
          </Sheet>
        ))}
    </>
  );
}

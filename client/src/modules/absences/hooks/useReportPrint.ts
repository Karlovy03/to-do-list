import { useEffect, useState } from 'react';
import { absencesApi, type AttendanceDay, type AttendanceQuery } from '../api/absences.api';

/**
 * Що друкує «В строю»: типово — «Особовий склад» (і за Ctrl+P), на прохання — довідку про вихід на роботу.
 * Довідка лишається на папері до кінця друку, потім знову «Особовий склад».
 */
export function useReportPrint() {
  const [days, setDays] = useState<AttendanceDay[] | null>(null);
  useEffect(() => {
    if (!days) return;
    const done = () => setDays(null);
    window.addEventListener('afterprint', done);
    window.print();
    return () => window.removeEventListener('afterprint', done);
  }, [days]);
  return {
    days,
    load: async (q: AttendanceQuery) => (await absencesApi.attendance(q)).days,
    print: setDays,
  };
}

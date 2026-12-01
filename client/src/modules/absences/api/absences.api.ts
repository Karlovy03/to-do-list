import { api, url } from '@/shared/api/client';
import type { Absence, AbsenceKind } from '@/shared/api/types';

export interface AbsenceInput {
  /** кому; без — собі */
  userId?: string;
  kind: AbsenceKind;
  startDay: string;
  endDay: string;
}

export type AbsenceChanges = Partial<Omit<AbsenceInput, 'userId'>>;

/** Довідка про вихід на роботу (ADR-0026): період — аркуш на день; загальна — один рядок на весь підрозділ */
export interface AttendanceQuery {
  from: string;
  to: string;
  unitId: string;
  mode: 'total' | 'split';
}

/** Рядок форми на підрозділ: колонки — причини в порядку паперової форми */
export interface AttendanceRow {
  unitName: string;
  staff: number | null;
  listed: number;
  columns: { count: number; names: string[] }[];
}

export interface AttendanceDay {
  day: string;
  rows: AttendanceRow[];
}

export const absenceKeys = {
  all: ['absences'] as const,
  range: (from: string, to: string) => ['absences', from, to] as const,
};

export const absencesApi = {
  list: (from: string, to: string) => api<Absence[]>('/absences', { query: { from, to } }),
  create: (input: AbsenceInput) => api<Absence>('/absences', { method: 'POST', body: input }),
  update: (id: string, changes: AbsenceChanges) => api<Absence>(`/absences/${id}`, { method: 'PATCH', body: changes }),
  remove: (id: string) => api<void>(`/absences/${id}`, { method: 'DELETE' }),
  /** Довідка файлом .xlsx; сервер віддає її лише керівникам підрозділу */
  attendanceUrl: (q: AttendanceQuery) => url('/absences/attendance.xlsx', { ...q }),
  /** Ті самі рядки — для друку або PDF у браузері */
  attendance: (q: AttendanceQuery) => api<{ days: AttendanceDay[] }>('/absences/attendance', { query: { ...q } }),
  /** «Вийшов на службу»: скорочує до вчора або знімає, якщо ще не почалась */
  end: (id: string) => api<Absence | undefined>(`/absences/${id}/end`, { method: 'POST', body: {} }),
};

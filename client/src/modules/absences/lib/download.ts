import { absencesApi, type AttendanceQuery } from '../api/absences.api';

/**
 * Скачати довідку: перехід за посиланням, на яке сервер відповідає «attachment», — браузер зберігає файл
 * з іменем із заголовка й лишається на сторінці (як «Шаблони»).
 */
export function downloadAttendance(q: AttendanceQuery) {
  const a = document.createElement('a');
  a.href = absencesApi.attendanceUrl(q);
  document.body.append(a);
  a.click();
  a.remove();
}

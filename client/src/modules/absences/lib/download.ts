import { absencesApi } from '../api/absences.api';

/**
 * Скачати довідку: перехід за посиланням, на яке сервер відповідає «attachment», — браузер зберігає файл
 * з іменем із заголовка й лишається на сторінці (як «Шаблони»).
 */
export function downloadAttendance(day: string, unitId: string, sub: boolean) {
  const a = document.createElement('a');
  a.href = absencesApi.attendanceUrl(day, unitId, sub);
  document.body.append(a);
  a.click();
  a.remove();
}

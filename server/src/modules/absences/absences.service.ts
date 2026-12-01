import type { AbsenceKind } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound } from '../../core/http-error';
import { tx } from '../../core/texts';
import { writeXlsx } from '../../core/xlsx/workbook';
import { addDays, dayKey, daysBetween, kyivDay } from '../../core/time';
import type { Viewer } from '../access';
import { unitsRepository } from '../units';
import { usersRepository } from '../users';
import { canChangeAbsence, canCreateAbsenceFor, canExportAttendance } from './absences.policy';
import { absencesRepository as repo } from './absences.repository';
import type { AttendanceQuery, CreateAbsenceInput, ListAbsencesQuery, UpdateAbsenceInput } from './absences.schemas';
import { attendanceRows } from './report/attendance';
import { attendanceSheet, dottedDay } from './report/attendance.sheet';
import { announce } from '../live';

/** Відсутності бачать усі (ADR-0019) — сигнал теж усім (ADR-0021) */
const announceAbsence = (id: string) => announce({ t: 'absence', id }, () => true);

/** До 120 днів поспіль; заднім числом — до 60 днів: лікарняний часто заводять уже після */
export const MAX_DAYS = 120;
export const MAX_BACK_DAYS = 60;
/** Догляд за дитиною й мобілізація тривають роками і почались давно: лише межа кінця — до трьох років наперед (ADR-0026) */
export const LONG_KINDS: readonly AbsenceKind[] = ['CHILD_CARE', 'MOBILIZED'];
export const MAX_LONG_AHEAD_DAYS = 3 * 366;

function checkDays(kind: AbsenceKind, start: string, end: string, today: string, startChanged: boolean) {
  if (end < start) throw badRequest('absence_bad_range');
  if (LONG_KINDS.includes(kind)) {
    if (daysBetween(today, end) > MAX_LONG_AHEAD_DAYS) throw badRequest('absence_too_far');
    return;
  }
  if (daysBetween(start, end) + 1 > MAX_DAYS) throw badRequest('absence_too_long');
  if (startChanged && daysBetween(start, today) > MAX_BACK_DAYS) throw badRequest('absence_too_old');
}

async function loadChangeable(viewer: Viewer, id: string) {
  const a = await repo.findById(id);
  if (!a) throw notFound();
  if (!canChangeAbsence(a, viewer)) throw forbidden('absence_change_not_allowed');
  return a;
}

export const absencesService = {
  /** Бачать усі — і факт, і вид (ADR-0019) */
  list: (q: ListAbsencesQuery) => repo.inRange(q.from, q.to),

  async create(viewer: Viewer, input: CreateAbsenceInput, now = new Date()) {
    const person = !input.userId || input.userId === viewer.id ? viewer : await usersRepository.findById(input.userId);
    if (!person || !person.isActive) throw badRequest('absence_person_not_found');
    if (!canCreateAbsenceFor(viewer, person)) throw forbidden('absence_not_allowed');
    checkDays(input.kind, input.startDay, input.endDay, kyivDay(now), true);
    if (await repo.overlapping(person.id, input.startDay, input.endDay)) throw conflict('absence_overlap');
    const created = await repo.create({ userId: person.id, kind: input.kind, startDay: input.startDay, endDay: input.endDay, createdById: viewer.id });
    announceAbsence(created.id);
    return created;
  },

  async update(viewer: Viewer, id: string, input: UpdateAbsenceInput, now = new Date()) {
    const a = await loadChangeable(viewer, id);
    const start = input.startDay ?? dayKey(a.startDay);
    const end = input.endDay ?? dayKey(a.endDay);
    checkDays(input.kind ?? a.kind, start, end, kyivDay(now), input.startDay !== undefined && input.startDay !== dayKey(a.startDay));
    if (await repo.overlapping(a.userId, start, end, a.id)) throw conflict('absence_overlap');
    const updated = await repo.update(id, input);
    announceAbsence(id);
    return updated;
  },

  /** Довідка про вихід на роботу за період (ADR-0026): рядки на кожен день; лише керівникам підрозділу */
  async attendanceDays(viewer: Viewer, q: AttendanceQuery) {
    const units = await unitsRepository.list();
    const root = units.find((u) => u.id === q.unitId);
    if (!root) throw notFound();
    if (!canExportAttendance(viewer, root.id)) throw forbidden('attendance_not_allowed');
    const people = await usersRepository.findActiveByUnits(units.map((u) => u.id));
    const absences = await repo.inRange(q.from, q.to, people.map((p) => p.id));
    const days = Array.from({ length: daysBetween(q.from, q.to) + 1 }, (_, i) => addDays(q.from, i));
    return days.map((day) => {
      const onDay = absences.filter((a) => dayKey(a.startDay) <= day && day <= dayKey(a.endDay));
      return { day, rows: attendanceRows(root, q.mode, units, people, onDay) };
    });
  },

  /** Той самий звіт файлом .xlsx — аркуш на кожен день */
  async attendance(viewer: Viewer, q: AttendanceQuery) {
    const days = await absencesService.attendanceDays(viewer, q);
    const date = q.from === q.to ? dottedDay(q.from) : `${dottedDay(q.from)}–${dottedDay(q.to)}`;
    return { file: writeXlsx(days.map((d) => attendanceSheet(d.rows, d.day))), name: tx('absences.report.file', { date }) };
  },

  async remove(viewer: Viewer, id: string) {
    await loadChangeable(viewer, id);
    await repo.remove(id);
    announceAbsence(id);
  },

  /**
   * «Вийшов на службу»: сьогодні людина вже на місці — відсутність закінчилась учора.
   * Ще не почалась (чи почалась сьогодні) — знімається зовсім; повертає null.
   */
  async end(viewer: Viewer, id: string, now = new Date()) {
    const a = await loadChangeable(viewer, id);
    const today = kyivDay(now);
    if (dayKey(a.endDay) < today) throw conflict('absence_already_over');
    if (dayKey(a.startDay) >= today) {
      await repo.remove(id);
      announceAbsence(id);
      return null;
    }
    const ended = await repo.update(id, { endDay: addDays(today, -1) });
    announceAbsence(id);
    return ended;
  },
};

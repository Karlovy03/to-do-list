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
import { attendanceRows, type ReportLate } from './report/attendance';
import { checkInsRepository } from './checkins/checkins.repository';
import { attendanceSheet, dottedDay } from './report/attendance.sheet';
import { announce } from '../live';
import { transaction } from '../../core/prisma';
import { absenceAudit } from './absences.audit';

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

/** Що саме вивантажено: підрозділ — назвою на момент вивантаження */
async function reportInfo(q: AttendanceQuery) {
  const unit = await unitsRepository.findById(q.unitId);
  return { unit: unit?.name ?? '', from: q.from, to: q.to, mode: q.mode };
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
    const created = await transaction(async (db) => {
      const a = await repo.create({ userId: person.id, kind: input.kind, startDay: input.startDay, endDay: input.endDay, createdById: viewer.id }, db);
      await absenceAudit.created(viewer, a, db);
      return a;
    });
    announceAbsence(created.id);
    return created;
  },

  async update(viewer: Viewer, id: string, input: UpdateAbsenceInput, now = new Date()) {
    const a = await loadChangeable(viewer, id);
    const start = input.startDay ?? dayKey(a.startDay);
    const end = input.endDay ?? dayKey(a.endDay);
    checkDays(input.kind ?? a.kind, start, end, kyivDay(now), input.startDay !== undefined && input.startDay !== dayKey(a.startDay));
    if (await repo.overlapping(a.userId, start, end, a.id)) throw conflict('absence_overlap');
    const updated = await transaction(async (db) => {
      const u = await repo.update(id, input, db);
      await absenceAudit.changed(viewer, 'update', a, u, db);
      return u;
    });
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
    const ids = people.map((p) => p.id);
    const [absences, marks] = await Promise.all([repo.inRange(q.from, q.to, ids), checkInsRepository.inRange(q.from, q.to, ids)]);
    const days = Array.from({ length: daysBetween(q.from, q.to) + 1 }, (_, i) => addDays(q.from, i));
    return days.map((day) => {
      const onDay = absences.filter((a) => dayKey(a.startDay) <= day && day <= dayKey(a.endDay));
      // запізнення — у «з інших причин» з приміткою, як у паперовому зразку (ADR-0031)
      const late: ReportLate[] = marks
        .filter((m) => m.status === 'LATE' && dayKey(m.day) === day)
        .map((m) => ({ userId: m.userId, label: m.note ? tx('absences.report.late_reason', { name: m.user.fullName, reason: m.note }) : tx('absences.report.late', { name: m.user.fullName }) }));
      return { day, rows: attendanceRows(root, q.mode, units, people, onDay, late) };
    });
  },

  /** Довідку для друку чи PDF теж вивантажено — у журнал дій (ADR-0029) */
  async attendancePrint(viewer: Viewer, q: AttendanceQuery) {
    const days = await absencesService.attendanceDays(viewer, q);
    await absenceAudit.exported(viewer, 'print', await reportInfo(q));
    return days;
  },

  /** Той самий звіт файлом .xlsx — аркуш на кожен день */
  async attendance(viewer: Viewer, q: AttendanceQuery) {
    const days = await absencesService.attendanceDays(viewer, q);
    await absenceAudit.exported(viewer, 'xlsx', await reportInfo(q));
    const date = q.from === q.to ? dottedDay(q.from) : `${dottedDay(q.from)}–${dottedDay(q.to)}`;
    return { file: writeXlsx(days.map((d) => attendanceSheet(d.rows, d.day))), name: tx('absences.report.file', { date }) };
  },

  async remove(viewer: Viewer, id: string) {
    const a = await loadChangeable(viewer, id);
    await transaction(async (db) => {
      await absenceAudit.removed(viewer, a, db);
      await repo.remove(id, db);
    });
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
      await transaction(async (db) => {
        await absenceAudit.removed(viewer, a, db);
        await repo.remove(id, db);
      });
      announceAbsence(id);
      return null;
    }
    const ended = await transaction(async (db) => {
      const u = await repo.update(id, { endDay: addDays(today, -1) }, db);
      await absenceAudit.changed(viewer, 'end', a, u, db);
      return u;
    });
    announceAbsence(id);
    return ended;
  },
};

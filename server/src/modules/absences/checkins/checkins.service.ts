import type { User } from '@prisma/client';
import { badRequest, conflict, forbidden, notFound } from '../../../core/http-error';
import { transaction } from '../../../core/prisma';
import { kyivDay } from '../../../core/time';
import { managesUnits, type Viewer } from '../../access';
import { announce } from '../../live';
import { subtreeIds, unitsRepository } from '../../units';
import { usersRepository } from '../../users';
import { absencesRepository } from '../absences.repository';
import { checkInAudit } from './checkins.audit';
import { canCorrectCheckIn, canEditWorkdays, canViewCheckIns } from './checkins.policy';
import { checkInsRepository as repo } from './checkins.repository';
import type { CorrectInput, ListCheckInsQuery, MarkInput } from './checkins.schemas';
import { serializeCheckIn } from './checkins.serializer';
import { isWorkday, readWorkdays, tidyWorkdays, type Workdays } from './workdays';

/** Відмітку бачать сама людина й ті, хто керує її підрозділом (ADR-0031) — їм і сигнал */
const announceCheckIn = (person: { id: string; unitId: string | null }) =>
  announce({ t: 'checkin', id: person.id }, (v) => v.id === person.id || managesUnits(v, [person.unitId]));

export const loadWorkdays = async () => readWorkdays(await repo.workdays());

export const checkInsService = {
  /** Картка «Сьогодні»: чи треба відмічатися і що вже відмічено */
  async mine(viewer: User, now = new Date()) {
    const day = kyivDay(now);
    const [workdays, absent, mark] = await Promise.all([loadWorkdays(), absencesRepository.absentOn([viewer.id], day), repo.find(viewer.id, day)]);
    const workday = isWorkday(day, workdays);
    return {
      day,
      workday,
      absent: absent.has(viewer.id),
      // хто без підрозділу, у стройовій не рахується — і не відмічається
      required: workday && !!viewer.unitId && !absent.has(viewer.id),
      checkIn: mark ? serializeCheckIn(mark) : null,
    };
  },

  /** Своя відмітка — лише сьогодні; день і час бере сервер */
  async mark(viewer: User, input: MarkInput, now = new Date()) {
    const day = kyivDay(now);
    if ((await absencesRepository.absentOn([viewer.id], day)).has(viewer.id)) throw conflict('checkin_absent');
    await repo.save(viewer.id, day, { status: input.status, note: input.status === 'LATE' ? input.note : '', setById: viewer.id, at: now });
    announceCheckIn(viewer);
    return checkInsService.mine(viewer, now);
  },

  /** Відмітки людей підрозділу (з підпорядкованими) за день — лише тим, хто ним керує */
  async list(viewer: Viewer, q: ListCheckInsQuery) {
    const units = await unitsRepository.list();
    if (!units.some((u) => u.id === q.unitId)) throw notFound();
    if (!canViewCheckIns(viewer, q.unitId)) throw forbidden('checkins_not_allowed');
    const people = await usersRepository.findActiveByUnits([...subtreeIds(q.unitId, units)]);
    const [workdays, marks] = await Promise.all([loadWorkdays(), repo.inRange(q.day, q.day, people.map((p) => p.id))]);
    return { day: q.day, workday: isWorkday(q.day, workdays), checkIns: marks.map(serializeCheckIn) };
  },

  /** Правка керівника: сьогодні або раніше; null — зняти відмітку. У журнал дій (ADR-0029) */
  async correct(viewer: Viewer, userId: string, day: string, input: CorrectInput, now = new Date()) {
    const person = await usersRepository.findById(userId);
    if (!person || !person.isActive) throw notFound();
    if (!canCorrectCheckIn(viewer, person)) throw forbidden('checkins_not_allowed');
    if (day > kyivDay(now)) throw badRequest('checkin_future');
    if ((await absencesRepository.absentOn([person.id], day)).has(person.id)) throw conflict('checkin_absent');
    const before = await repo.find(person.id, day);
    const note = input.status === 'LATE' ? input.note : '';
    await transaction(async (db) => {
      if (input.status) await repo.save(person.id, day, { status: input.status, note, setById: viewer.id, at: now }, db);
      else await repo.remove(person.id, day, db);
      await checkInAudit.corrected(viewer, person, day, before && { status: before.status, note: before.note }, input.status && { status: input.status, note }, db);
    });
    announceCheckIn(person);
    const after = await repo.find(person.id, day);
    return after ? serializeCheckIn(after) : null;
  },

  workdays: loadWorkdays,

  async saveWorkdays(viewer: Viewer, next: Workdays) {
    if (!canEditWorkdays(viewer)) throw forbidden();
    const value = tidyWorkdays(next);
    const before = await loadWorkdays();
    await transaction(async (db) => {
      await repo.saveWorkdays(value, db);
      await checkInAudit.workdays(viewer, before, value, db);
    });
    return value;
  },
};

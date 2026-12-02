import { kyivDay, kyivParts } from '../../../core/time';
import { absencesRepository, checkInsRepository, isWorkday, loadWorkdays } from '../../absences';
import { usersRepository } from '../../users';
import { checkInReminderPayload, checkInSummaryPayload, pushOnly } from '../notify.service';
import { checkInDue, planCheckIns, readSent, type CheckInPlan } from './checkin-plan';

/** Під блокуванням нагадувань: рішення й позначка «сьогодні вже надіслано» (ADR-0031) */
export async function decideCheckIns(now: Date): Promise<(CheckInPlan & { day: string }) | null> {
  const day = kyivDay(now);
  const sent = readSent(await checkInsRepository.sent());
  const due = checkInDue(kyivParts(now).minuteOfDay, day, sent);
  if (!due.remind && !due.summary) return null;
  if (!isWorkday(day, await loadWorkdays())) return null;
  const [people, admins] = await Promise.all([usersRepository.findActiveWithUnit(), usersRepository.findActiveAdmins()]);
  const ids = people.map((p) => p.id);
  const [marked, absent] = await Promise.all([checkInsRepository.markedOn(ids, day), absencesRepository.absentOn([...new Set([...ids, ...admins.map((a) => a.id)])], day)]);
  // спершу позначка — збій push не повинен давати повторів щохвилини
  await checkInsRepository.markSent({ reminded: due.remind ? day : sent.reminded, summarized: due.summary ? day : sent.summarized });
  return { day, ...planCheckIns({ due, people: ids, admins: admins.map((a) => a.id), marked, absent }) };
}

export async function sendCheckIns(plan: CheckInPlan & { day: string }) {
  if (plan.remind.length) await pushOnly(plan.remind, checkInReminderPayload(plan.day));
  if (plan.summary) await pushOnly(plan.summary.to, checkInSummaryPayload(plan.summary.missing, plan.day));
}

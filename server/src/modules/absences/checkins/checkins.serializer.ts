import type { CheckInFull } from './checkins.repository';

/** Час відмітки показуємо, лише якщо її поставила сама людина: правка керівника — не час приходу */
export function serializeCheckIn(c: CheckInFull) {
  const self = c.setById === c.userId;
  return {
    userId: c.userId,
    status: c.status,
    note: c.note,
    at: self ? c.at.toISOString() : null,
    correctedBy: self || !c.setBy ? null : c.setBy.fullName,
  };
}

export type CheckInDto = ReturnType<typeof serializeCheckIn>;

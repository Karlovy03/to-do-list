/** Хто що може в листуванні (ADR-0036). Адміністратор тут нічим не відрізняється від інших — навмисно */

export interface MemberRow {
  userId: string;
  leftAt: Date | null;
  joinedEpoch: number;
}
export interface ConversationLike {
  kind: 'DIRECT' | 'GROUP';
  createdById: string;
  members: MemberRow[];
}

export const activeMembers = <M extends MemberRow>(c: { members: M[] }) => c.members.filter((m) => !m.leftAt);

/** Учасник — лише той, хто не вийшов; решті розмова «не існує» (404) */
export const memberOf = <M extends MemberRow>(c: { members: M[] }, userId: string) => activeMembers(c).find((m) => m.userId === userId) ?? null;

/** Назву й склад групи змінює лише автор, поки він у групі; розмову двох — ніхто */
export const canManageGroup = (c: ConversationLike, userId: string) => c.kind === 'GROUP' && c.createdById === userId && !!memberOf(c, userId);

/** Прибрати можна іншого (автор групи) або себе (вийти); з розмови двох не виходять */
export function canRemoveMember(c: ConversationLike, actorId: string, targetId: string) {
  if (c.kind !== 'GROUP' || !memberOf(c, targetId) || !memberOf(c, actorId)) return false;
  return actorId === targetId || canManageGroup(c, actorId);
}

/** Розмова двох — одна на пару, незалежно від того, хто почав */
export const directKey = (a: string, b: string) => [a, b].sort().join(':');

/**
 * Нова епоха загорнута рівно для тих, кому належить: для кожного активного учасника з ключем — його поточної версії,
 * і ні для кого більше. Інакше сервер прийняв би ключ, якого хтось не отримає, або дав би його сторонньому.
 */
export function wrapsCover(wraps: { userId: string; keyVersion: number }[], expected: Map<string, number>) {
  if (wraps.length !== expected.size) return false;
  const seen = new Set<string>();
  for (const w of wraps) {
    if (seen.has(w.userId) || expected.get(w.userId) !== w.keyVersion) return false;
    seen.add(w.userId);
  }
  return true;
}

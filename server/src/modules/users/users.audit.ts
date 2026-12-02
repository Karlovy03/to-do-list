import type { User } from '@prisma/client';
import { actionFor, created, diff, passwordChanged, type AuditChange, type AuditValue, type AuditInput } from '../audit';
import { unitsRepository } from '../units';

/** Поля облікового запису в журналі дій (ADR-0029); порядок — як у журналі. Пароль — окремо, лише факт */
export const USER_FIELDS = ['login', 'fullName', 'position', 'role', 'unit', 'isActive', 'email', 'workPhone', 'mobilePhone', 'mobileVisibility'] as const;

/** Підрозділ — назвою на момент дії: перейменування згодом не змінює запис */
const unitName = async (id: string | null | undefined) => (id ? ((await unitsRepository.findById(id))?.name ?? null) : null);

type UserLike = Pick<User, 'login' | 'fullName' | 'position' | 'role' | 'unitId' | 'isActive' | 'email' | 'workPhone' | 'mobilePhone' | 'mobileVisibility'>;

export async function userSnapshot(u: UserLike): Promise<Record<string, AuditValue>> {
  const { unitId, ...rest } = u;
  return { ...rest, unit: await unitName(unitId) };
}

const actor = (a: User) => ({ id: a.id, fullName: a.fullName });

export async function userCreatedEntry(by: User, u: User): Promise<AuditInput> {
  return { actor: actor(by), area: 'USERS', action: 'create', target: { id: u.id, name: u.fullName }, changes: created(await userSnapshot(u), USER_FIELDS) };
}

/** null — нічого не змінилося, запис не потрібен */
export async function userUpdatedEntry(by: User, before: User, input: Partial<Record<string, unknown>>, after: User): Promise<AuditInput | null> {
  const afterSnap = await userSnapshot(after);
  // лише поля, що були в запиті: інакше побічні зміни (версія токена) не потрапляють, а зайвих рядків немає
  const asked = Object.fromEntries(USER_FIELDS.map((f) => [f, (f === 'unit' ? 'unitId' : f) in input ? afterSnap[f] : undefined]));
  const changes: AuditChange[] = diff(await userSnapshot(before), asked, USER_FIELDS);
  if (input.password) changes.push(passwordChanged());
  if (!changes.length) return null;
  return { actor: actor(by), area: 'USERS', action: actionFor(changes), target: { id: after.id, name: after.fullName }, changes };
}

/** Людина змінила свій пароль сама — теж запис, лише факт */
export const ownPasswordEntry = (u: User): AuditInput => ({
  actor: actor(u),
  area: 'USERS',
  action: 'password',
  target: { id: u.id, name: u.fullName },
  changes: [passwordChanged()],
});

/** Адміністратор прибрав фото іншої людини */
export const avatarRemovedEntry = (by: User, u: User): AuditInput => ({
  actor: actor(by),
  area: 'USERS',
  action: 'update',
  target: { id: u.id, name: u.fullName },
  changes: [{ field: 'avatar', from: true, to: false }],
});

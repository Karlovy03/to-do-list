import type { User } from '@prisma/client';

type Person = Pick<User, 'id' | 'role' | 'unitId'>;
type Target = Pick<User, 'id' | 'unitId' | 'mobileVisibility'>;

/** Мобільний (ADR-0025): усім — якщо людина так обрала; інакше — їй самій, її підрозділу й адміністратору */
export function canSeeMobile(viewer: Person, target: Target): boolean {
  if (target.mobileVisibility === 'ALL' || viewer.id === target.id || viewer.role === 'ADMIN') return true;
  return target.unitId !== null && viewer.unitId === target.unitId;
}

/** Пошту, телефони й фото змінює сама людина або адміністратор; ПІБ, посаду, підрозділ — лише адміністратор */
export const canEditContacts = (actor: Person, targetId: string) => actor.id === targetId || actor.role === 'ADMIN';

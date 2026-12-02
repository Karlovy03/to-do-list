import { managesUnits, type PolicyUser } from '../../access';

/**
 * Щоденна відмітка (ADR-0031). Свою — кожен і лише сьогодні (це перевіряє сервіс).
 * Чужі бачать і виправляють ті, хто відповідає за людей підрозділу: керівник за вертикаллю, директор, адміністратор.
 */
export const canViewCheckIns = (u: PolicyUser, unitId: string) => managesUnits(u, [unitId]);

export const canCorrectCheckIn = (u: PolicyUser, person: { unitId: string | null }) => managesUnits(u, [person.unitId]);

/** Винятки робочих днів — налаштування для всіх, лише адміністратор */
export const canEditWorkdays = (u: Pick<PolicyUser, 'role'>) => u.role === 'ADMIN';

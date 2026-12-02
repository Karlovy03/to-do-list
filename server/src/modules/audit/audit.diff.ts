/** Значення поля в журналі: рядок, число, так/ні, перелік (чисел чи імен) або «не вказано» (null) */
export type AuditValue = string | number | boolean | number[] | string[] | null;
export interface AuditChange {
  field: string;
  from: AuditValue;
  to: AuditValue;
}
export type AuditAction =
  | 'create' | 'update' | 'delete' | 'password' | 'activate' | 'deactivate'
  // завдання: зміни стану й контролю (ADR-0002), відсоток готовності
  | 'start' | 'done' | 'done_part' | 'return' | 'close_early' | 'cancel' | 'reopen' | 'progress' | 'control_on' | 'control_change' | 'control_off'
  // відсутність закінчена днем раніше («вийшов на службу»)
  | 'end'
  // щоденна відмітка, виправлена керівником (ADR-0031)
  | 'checkin'
  // винятки робочих днів для відмітки
  | 'workdays'
  // вивантаження: файл шаблону, довідки
  | 'download'
  // відновлення бази з резервної копії (ADR-0030)
  | 'restore';

/** Поле, значення якого в журнал не потрапляє ніколи — лише факт зміни */
export const SECRET_FIELD = 'password';

const same = (a: AuditValue, b: AuditValue) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Рядки «було → стало» для полів, що справді змінилися; порядок — як у fields.
 * Поле, якого немає в after, не змінювалося (часткове оновлення).
 */
export function diff<F extends string>(
  before: { readonly [K in F]?: AuditValue },
  after: { readonly [K in F]?: AuditValue | undefined },
  fields: readonly F[],
): AuditChange[] {
  const out: AuditChange[] = [];
  for (const field of fields) {
    const to = after[field];
    if (to === undefined) continue;
    const from = before[field] ?? null;
    if (!same(from, to)) out.push({ field, from, to });
  }
  return out;
}

/** Видалення: лише «було», порожні значення не показуємо */
export const removed = <F extends string>(values: { readonly [K in F]?: AuditValue }, fields: readonly F[]): AuditChange[] =>
  fields.filter((f) => values[f] != null && values[f] !== '').map((field) => ({ field, from: values[field] ?? null, to: null }));

/** Створення: лише «стало», порожні значення не показуємо */
export const created = <F extends string>(values: { readonly [K in F]?: AuditValue }, fields: readonly F[]): AuditChange[] =>
  fields.filter((f) => values[f] != null && values[f] !== '').map((field) => ({ field, from: null, to: values[field] ?? null }));

/** Пароль у журналі — лише факт: жодного значення, навіть хешу */
export const passwordChanged = (): AuditChange => ({ field: SECRET_FIELD, from: null, to: null });

/** Назва дії за змінами: лише пароль — «змінено пароль»; лише активність — «вимкнено / увімкнено» */
export function actionFor(changes: AuditChange[]): AuditAction {
  if (changes.length === 1 && changes[0].field === SECRET_FIELD) return 'password';
  if (changes.length === 1 && changes[0].field === 'isActive') return changes[0].to ? 'activate' : 'deactivate';
  return 'update';
}

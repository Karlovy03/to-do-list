/** Пошук і «Мій підрозділ» — в адресі (ADR-0022): переживають оновлення й повернення з картки */
export interface ContactsParams {
  q: string;
  mine: boolean;
}

export const readContacts = (sp: URLSearchParams): ContactsParams => ({ q: sp.get('q') ?? '', mine: sp.get('unit') === 'mine' });

export function writeContacts(p: ContactsParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (p.q) sp.set('q', p.q);
  if (p.mine) sp.set('unit', 'mine');
  return sp;
}

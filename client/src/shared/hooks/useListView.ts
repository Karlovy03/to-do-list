import { useState } from 'react';

export type ListView = 'cards' | 'table';

const read = (key: string): ListView => {
  try {
    return localStorage.getItem(key) === 'table' ? 'table' : 'cards';
  } catch {
    return 'cards';
  }
};

/** Вигляд списку запам'ятовується на цьому пристрої; без сховища — картки */
export function useListView(key: string) {
  const [view, setView] = useState<ListView>(() => read(key));
  const change = (v: ListView) => {
    setView(v);
    try {
      localStorage.setItem(key, v);
    } catch {
      /* приватне вікно: вибір діє до перезавантаження */
    }
  };
  return [view, change] as const;
}

/** Порції «Показати ще» (рішення 02.12): картки — 20 на комп'ютері й 15 на телефоні, таблиця — 50 і 30 */
export const listPageSize = (phone: boolean, view: ListView) => (view === 'table' ? (phone ? 30 : 50) : phone ? 15 : 20);

import type { IconName } from '@/shared/ui';

export type PaletteGroup = 'tasks' | 'sections' | 'actions';

export interface PaletteItem {
  id: string;
  group: PaletteGroup;
  title: string;
  sub?: string;
  /** клавіші праворуч: «Enter», «N», «Ctrl B» */
  hint?: string;
  icon: IconName;
  run: () => void;
}

export const GROUPS: PaletteGroup[] = ['tasks', 'sections', 'actions'];

/** Збіг без урахування регістру й апострофів; порожній запит — усе */
export function matches(text: string, query: string) {
  const norm = (s: string) => s.toLocaleLowerCase('uk').replace(/[’'ʼ]/g, '');
  const q = norm(query.trim());
  return !q || norm(text).includes(q);
}

/** Групи в порядку макета; порожні не показуються */
export function groupItems(items: PaletteItem[]) {
  return GROUPS.map((g) => ({ group: g, items: items.filter((i) => i.group === g) })).filter((g) => g.items.length > 0);
}

/** Стрілки ходять по колу, як у звичних палітрах команд */
export const step = (index: number, delta: number, count: number) => (count ? (index + delta + count) % count : 0);

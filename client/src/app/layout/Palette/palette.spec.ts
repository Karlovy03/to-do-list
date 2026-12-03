import { describe, expect, it } from 'vitest';
import { groupItems, matches, step, type PaletteItem } from './palette';

const item = (id: string, group: PaletteItem['group']): PaletteItem => ({ id, group, title: id, icon: 'list', run: () => undefined });

describe('швидкий пошук Ctrl+K', () => {
  it('збіг без регістру й апострофа', () => {
    expect(matches('Довідка для наради', 'дові')).toBe(true);
    expect(matches('Об’єднати', "об'єд")).toBe(true);
    expect(matches('Календар', 'захід')).toBe(false);
    expect(matches('Будь-що', '  ')).toBe(true);
  });

  it('групи в порядку макета: завдання → розділи → дії, порожні зникають', () => {
    const g = groupItems([item('a', 'actions'), item('s', 'sections')]);
    expect(g.map((x) => x.group)).toEqual(['sections', 'actions']);
  });

  it('стрілки ходять по колу', () => {
    expect(step(0, -1, 3)).toBe(2);
    expect(step(2, 1, 3)).toBe(0);
    expect(step(0, 1, 0)).toBe(0);
  });
});

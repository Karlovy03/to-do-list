import { describe, expect, it } from 'vitest';
import { listPageSize } from './useListView';

describe('порції «Показати ще»', () => {
  it('картки: 20 на комп’ютері, 15 на телефоні', () => {
    expect(listPageSize(false, 'cards')).toBe(20);
    expect(listPageSize(true, 'cards')).toBe(15);
  });

  it('таблиця: 50 на комп’ютері, 30 на телефоні', () => {
    expect(listPageSize(false, 'table')).toBe(50);
    expect(listPageSize(true, 'table')).toBe(30);
  });
});

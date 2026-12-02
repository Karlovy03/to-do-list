import { describe, expect, it } from 'vitest';
import { pageSize, scopePath } from './paths';

describe('адреси розділів і архіву', () => {
  it('робочі списки — як були', () => {
    expect(scopePath('mine')).toBe('/');
    expect(scopePath('controlled')).toBe('/control');
    expect(scopePath('all')).toBe('/all');
  });
  it('архів кожного розділу — під /archive', () => {
    expect(scopePath('mine', true)).toBe('/archive');
    expect(scopePath('authored', true)).toBe('/archive/authored');
  });
  it('порції: телефон 15, комп’ютер 20', () => {
    expect(pageSize(true)).toBe(15);
    expect(pageSize(false)).toBe(20);
  });
});

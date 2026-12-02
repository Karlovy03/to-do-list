import { describe, expect, it } from 'vitest';
import { size, when } from './format';

describe('формат копій (Figma 63)', () => {
  it('розмір — мегабайти з десятою частиною, менше мегабайта — кілобайти', () => {
    expect(size(4.3 * 1024 * 1024)).toBe('4,3 МБ');
    expect(size(812 * 1024)).toBe('812 КБ');
  });

  it('час — день з великої літери і година за Києвом', () => {
    const now = new Date('2026-12-02T10:00:00Z'); // 12:00 за Києвом
    expect(when('2026-12-02T01:17:00Z', now)).toBe('Сьогодні, 03:17');
    expect(when('2026-11-30T12:20:00Z', now)).toBe('30 листопада, 14:20');
  });
});

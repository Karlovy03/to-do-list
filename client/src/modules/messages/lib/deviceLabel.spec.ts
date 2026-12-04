import { describe, expect, it } from 'vitest';
import { deviceLabel } from './deviceLabel';

describe('назва пристрою', () => {
  it('комп’ютер і телефон за User-Agent', () => {
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36')).toBe('Комп’ютер · Chrome, Windows');
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36')).toBe('Телефон · Chrome, Android');
    expect(deviceLabel('щось невідоме')).toBe('Комп’ютер');
  });
});

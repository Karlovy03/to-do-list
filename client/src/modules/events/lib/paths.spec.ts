import { describe, expect, it } from 'vitest';
import { eventsBase } from './paths';

describe('адреси заходів', () => {
  it('робочий список і «Архів» минулих', () => {
    expect(eventsBase()).toBe('/events');
    expect(eventsBase(true)).toBe('/events/archive');
  });
});

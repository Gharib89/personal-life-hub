import { describe, expect, it } from 'vitest';
import { FixedClock } from '../src/clock/adapters/fixed-clock.ts';
import { SystemClock } from '../src/clock/adapters/system-clock.ts';

describe('the fixed Clock', () => {
  it('reports the instant it was fixed at, however many times it is read', () => {
    const clock = new FixedClock(new Date('2026-12-03T07:00:00Z'));
    expect(clock.now().toISOString()).toBe('2026-12-03T07:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-12-03T07:00:00.000Z');
  });

  it('hands out copies so a caller cannot move it by mutating what it read', () => {
    const clock = new FixedClock(new Date('2026-12-03T07:00:00Z'));
    clock.now().setUTCFullYear(1999);
    expect(clock.now().toISOString()).toBe('2026-12-03T07:00:00.000Z');
  });

  it('moves to the instant it is set to', () => {
    const clock = new FixedClock(new Date('2026-12-03T07:00:00Z'));
    clock.set(new Date('2026-01-01T00:00:00Z'));
    expect(clock.now().toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('advances forward and refuses to go backwards', () => {
    const clock = new FixedClock(new Date('2026-12-03T07:00:00Z'));
    clock.advanceTo(new Date('2026-12-03T09:00:00Z'));
    expect(clock.now().toISOString()).toBe('2026-12-03T09:00:00.000Z');
    expect(() => clock.advanceTo(new Date('2026-12-03T08:00:00Z'))).toThrow();
  });
});

describe('the system Clock', () => {
  it('reports a time close to the real one', () => {
    const before = Date.now();
    const read = new SystemClock().now().getTime();
    expect(read).toBeGreaterThanOrEqual(before);
    expect(read - before).toBeLessThan(5_000);
  });
});

import { describe, expect, it } from 'vitest';
import {
  currentTimeZone,
  formatDuration,
  formatLocalDate,
  formatTimeOfDay,
  localDateOf,
  nowIso,
  secondsBetween,
} from './time';

const NY = 'America/New_York';

describe('localDateOf', () => {
  it('uses the time zone, not UTC, across midnight', () => {
    // 03:30 UTC on Dec 1 is still 22:30 on Nov 30 in New York (EST, UTC-5).
    expect(localDateOf('2026-12-01T03:30:00.000Z', NY)).toBe('2026-11-30');
    expect(localDateOf('2026-12-01T05:00:00.000Z', NY)).toBe('2026-12-01');
    expect(localDateOf('2026-12-01T04:59:59.999Z', NY)).toBe('2026-11-30');
  });

  it('handles the spring-forward day (2026-03-08)', () => {
    // Before 07:00 UTC New York is EST; from 07:00 UTC it is EDT.
    expect(localDateOf('2026-03-08T04:59:00.000Z', NY)).toBe('2026-03-07');
    expect(localDateOf('2026-03-08T05:00:00.000Z', NY)).toBe('2026-03-08');
    expect(localDateOf('2026-03-09T03:59:00.000Z', NY)).toBe('2026-03-08');
    expect(localDateOf('2026-03-09T04:00:00.000Z', NY)).toBe('2026-03-09');
  });

  it('handles the fall-back day (2026-11-01)', () => {
    // Midnight EDT is 04:00 UTC; the day ends at 05:00 UTC because the clock goes back.
    expect(localDateOf('2026-11-01T03:59:00.000Z', NY)).toBe('2026-10-31');
    expect(localDateOf('2026-11-01T04:00:00.000Z', NY)).toBe('2026-11-01');
    expect(localDateOf('2026-11-02T04:59:00.000Z', NY)).toBe('2026-11-01');
    expect(localDateOf('2026-11-02T05:00:00.000Z', NY)).toBe('2026-11-02');
  });

  it('rejects an invalid date', () => {
    expect(() => localDateOf('nope', NY)).toThrow(RangeError);
  });
});

describe('time helpers', () => {
  it('nowIso uses the given clock', () => {
    expect(nowIso(() => new Date('2026-11-30T14:05:00.000Z'))).toBe('2026-11-30T14:05:00.000Z');
  });

  it('currentTimeZone returns a non-empty zone name', () => {
    expect(currentTimeZone().length).toBeGreaterThan(0);
  });

  it('formatDuration', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3600)).toBe('1:00:00');
    expect(formatDuration(3725.9)).toBe('1:02:05');
    expect(formatDuration(-4)).toBe('0:00');
  });

  it('secondsBetween', () => {
    expect(secondsBetween('2026-11-30T14:00:00.000Z', '2026-11-30T14:01:30.500Z')).toBe(90);
    expect(secondsBetween('2026-11-30T14:01:00.000Z', '2026-11-30T14:00:00.000Z')).toBe(0);
  });

  it('formatLocalDate does not shift the day', () => {
    expect(formatLocalDate('2026-11-30')).toBe('Mon, Nov 30, 2026');
  });

  it('formatTimeOfDay uses the time zone', () => {
    expect(formatTimeOfDay('2026-11-30T19:05:00.000Z', NY)).toMatch(/^2:05\sPM$/);
  });
});

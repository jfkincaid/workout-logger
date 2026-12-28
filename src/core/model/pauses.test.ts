import { describe, expect, it } from 'vitest';
import { activeMs, clampPauses, isPaused, pausedMs } from './pauses';
import type { WorkoutPause } from './types';

const T = (m: number, s = 0): string => new Date(Date.UTC(2026, 11, 1, 12, m, s)).toISOString();
const MIN = 60_000;
const start = T(0);

const closed = (a: number, b: number): WorkoutPause => ({
  startedAt: T(a),
  endedAt: T(b),
  reason: 'paused',
});
const open = (a: number): WorkoutPause => ({ startedAt: T(a), endedAt: null, reason: 'paused' });

describe('pause helpers', () => {
  it('a workout never paused', () => {
    const w = { startedAt: start, pauses: [] };
    expect(isPaused(w)).toBe(false);
    expect(pausedMs(w, Date.parse(T(30)))).toBe(0);
    expect(activeMs(w, Date.parse(T(30)))).toBe(30 * MIN);
  });

  it('one closed pause is taken off the workout time', () => {
    const w = { startedAt: start, pauses: [closed(10, 15)] };
    expect(isPaused(w)).toBe(false);
    expect(pausedMs(w, Date.parse(T(30)))).toBe(5 * MIN);
    expect(activeMs(w, Date.parse(T(30)))).toBe(25 * MIN);
  });

  it('an open pause counts up to now, so the clock stands still', () => {
    const w = { startedAt: start, pauses: [open(10)] };
    expect(isPaused(w)).toBe(true);
    expect(pausedMs(w, Date.parse(T(14)))).toBe(4 * MIN);
    expect(activeMs(w, Date.parse(T(14)))).toBe(10 * MIN);
    expect(activeMs(w, Date.parse(T(20)))).toBe(10 * MIN);
  });

  it('there is no workout time before the start, then it counts from the new start', () => {
    const waiting = { startedAt: start, pauses: [], notStarted: true as const };
    expect(activeMs(waiting, Date.parse(T(30)))).toBe(0);
    const begun = { startedAt: T(10), pauses: [] };
    expect(activeMs(begun, Date.parse(T(30)))).toBe(20 * MIN);
  });

  it('workout time is never below zero', () => {
    const w = { startedAt: start, pauses: [closed(0, 10)] };
    expect(activeMs(w, Date.parse(T(5)))).toBe(0);
  });
});

describe('clampPauses', () => {
  it('drops pauses that start at or after the finish', () => {
    expect(clampPauses([closed(5, 6), closed(20, 25), open(30)], T(20))).toEqual([closed(5, 6)]);
  });

  it('cuts a pause that runs past the finish', () => {
    expect(clampPauses([closed(10, 30)], T(20))).toEqual([closed(10, 20)]);
  });

  it('closes an open pause at the finish', () => {
    expect(clampPauses([open(10)], T(20))).toEqual([closed(10, 20)]);
  });

  it('leaves earlier pauses alone', () => {
    expect(clampPauses([closed(1, 2)], T(20))).toEqual([closed(1, 2)]);
  });
});

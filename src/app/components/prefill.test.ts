import { describe, expect, it } from 'vitest';
import type { WorkoutSet } from '../../core/model/types';
import { nextPrefill } from './prefill';

const mk = (
  order: number,
  weight: number,
  reps: number,
  rir: number | null,
  kind: WorkoutSet['kind'] = 'working',
): WorkoutSet => ({
  id: `s${order}`,
  workoutId: 'w',
  workoutExerciseId: 'we',
  exerciseId: 'a',
  order,
  kind,
  weight,
  weightUnit: 'lb',
  reps,
  rir,
  completedAt: '2026-11-26T15:00:00.000Z',
  createdAt: '2026-11-26T15:00:00.000Z',
  updatedAt: '2026-11-26T15:00:00.000Z',
});

const last = [
  mk(0, 95, 10, null, 'warmup'),
  mk(1, 135, 5, null, 'warmup'),
  mk(2, 185, 8, 2),
  mk(3, 185, 7, 1),
];
const w = (weight: number, reps: number): WorkoutSet => mk(0, weight, reps, null, 'warmup');
const k = (weight: number, reps: number, rir: number | null): WorkoutSet =>
  mk(0, weight, reps, rir);

describe('nextPrefill', () => {
  it('starts at last time’s first warm-up with the chip on', () => {
    expect(nextPrefill([], last)).toEqual({ weight: 95, reps: 10, rir: null, warmup: true });
  });
  it('moves to the next warm-up', () => {
    expect(nextPrefill([w(95, 10)], last)).toEqual({
      weight: 135,
      reps: 5,
      rir: null,
      warmup: true,
    });
  });
  it('moves to the first working set after the warm-ups', () => {
    expect(nextPrefill([w(95, 10), w(135, 5)], last)).toEqual({
      weight: 185,
      reps: 8,
      rir: 2,
      warmup: false,
    });
  });
  it('copies the previous set once last time’s sets are used up', () => {
    expect(nextPrefill([w(95, 10), w(135, 5), k(185, 8, 2), k(190, 8, 1)], last)).toEqual({
      weight: 190,
      reps: 8,
      rir: 1,
      warmup: false,
    });
  });
  it('does not shift working sets when a warm-up is skipped', () => {
    expect(nextPrefill([w(95, 10), k(185, 8, 2)], last)).toMatchObject({
      weight: 185,
      reps: 7,
      rir: 1,
      warmup: false,
    });
  });
  it('moves on to working sets after an extra warm-up', () => {
    expect(nextPrefill([w(95, 10), w(135, 5), w(155, 3)], last)).toMatchObject({
      weight: 185,
      reps: 8,
      rir: 2,
      warmup: false,
    });
  });
  it('does not bring back warm-ups after a working set', () => {
    const logged = [k(185, 8, 2), w(95, 10)];
    expect(nextPrefill(logged, last)).toMatchObject({ weight: 185, reps: 7, warmup: false });
  });
  it('starts at the first working set when last time had no warm-ups', () => {
    expect(nextPrefill([], [mk(0, 185, 8, 2), mk(1, 185, 7, 1)])).toEqual({
      weight: 185,
      reps: 8,
      rir: 2,
      warmup: false,
    });
  });
  it('is empty with no history and nothing logged, and copies with no history', () => {
    expect(nextPrefill([], [])).toEqual({ weight: null, reps: null, rir: null, warmup: false });
    expect(nextPrefill([k(100, 5, 3)], [])).toEqual({
      weight: 100,
      reps: 5,
      rir: 3,
      warmup: false,
    });
  });
});

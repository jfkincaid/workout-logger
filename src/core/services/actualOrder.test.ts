import { describe, expect, it } from 'vitest';
import { actualOrder } from './actualOrder';
import type { WorkoutExercise, WorkoutSet } from '../model/types';

const rows: WorkoutExercise[] = ['A', 'B', 'C'].map((id, order) => ({
  id,
  workoutId: 'w',
  exerciseId: id.toLowerCase(),
  order,
  routineItemId: null,
}));

const set = (we: string, createdAt: string, completedAt = createdAt): WorkoutSet => ({
  id: `${we}-${createdAt}`,
  workoutId: 'w',
  workoutExerciseId: we,
  exerciseId: we.toLowerCase(),
  order: 0,
  kind: 'working',
  weight: 100,
  weightUnit: 'lb',
  reps: 5,
  rir: null,
  completedAt,
  createdAt,
  updatedAt: createdAt,
});

const t = (n: number) => `2026-12-01T10:00:0${n}.000Z`;
const ids = (list: WorkoutExercise[]) => list.map((r) => r.id).join('');

describe('actualOrder', () => {
  it('orders by the first set logged', () => {
    expect(ids(actualOrder(rows, [set('C', t(1)), set('A', t(2)), set('B', t(3))]))).toBe('CAB');
  });
  it('counts only the first set of each exercise', () => {
    const sets = [set('B', t(1)), set('A', t(2)), set('A', t(5)), set('C', t(3))];
    expect(ids(actualOrder(rows, sets))).toBe('BAC');
  });
  it('puts exercises with no sets last, in planned order', () => {
    expect(ids(actualOrder(rows, [set('C', t(1)), set('A', t(2))]))).toBe('CAB');
    expect(ids(actualOrder(rows, [set('C', t(1))]))).toBe('CAB');
  });
  it('keeps planned order for equal times', () => {
    expect(ids(actualOrder(rows, [set('B', t(1)), set('A', t(1)), set('C', t(2))]))).toBe('ABC');
  });
  it('ignores completedAt', () => {
    expect(
      ids(actualOrder(rows, [set('A', t(2), t(0)), set('B', t(1), t(9)), set('C', t(3))])),
    ).toBe('BAC');
  });
  it('counts a cardio piece like a set', () => {
    const cardio = rows.map((r) =>
      r.id === 'C'
        ? {
            ...r,
            pieces: [
              {
                id: 'p',
                order: 0,
                seconds: 60,
                distance: null,
                distanceUnit: 'mi' as const,
                speed: null,
                incline: null,
                level: null,
                effort: null,
                completedAt: t(1),
                createdAt: t(1),
                updatedAt: t(1),
              },
            ],
          }
        : r,
    );
    expect(ids(actualOrder(cardio, [set('A', t(2)), set('B', t(3))]))).toBe('CAB');
  });
  it('leaves planned order with no sets', () => {
    expect(ids(actualOrder(rows, []))).toBe('ABC');
  });
});

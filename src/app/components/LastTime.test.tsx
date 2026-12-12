import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Exercise, WorkoutSet } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { ExerciseCard, lastTimeText } from './ExerciseCard';

const exercise: Exercise = {
  id: 'a',
  name: 'Bench Press (Barbell)',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const mk = (
  order: number,
  weight: number,
  reps: number,
  rir: number | null,
  kind: WorkoutSet['kind'] = 'working',
): WorkoutSet => ({
  id: `s${order}`,
  workoutId: 'old',
  workoutExerciseId: 'old-we',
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

describe('lastTimeText', () => {
  const perf = { localDate: '2026-11-26' };
  it('says First time with no history', () => {
    expect(lastTimeText(null, [], true)).toBe('First time');
  });
  it('lists working sets with RIR', () => {
    expect(
      lastTimeText(perf, [mk(0, 185, 8, 2), mk(1, 185, 7, 1), mk(2, 175, 10, null)], true),
    ).toBe('Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1, 175×10');
    expect(
      lastTimeText(perf, [mk(0, 185, 8, 2), mk(1, 185, 7, 1), mk(2, 175, 10, null)], true),
    ).not.toContain('@');
  });
  it('shows at most 4 sets, then an ellipsis', () => {
    const sets = [0, 1, 2, 3, 4].map((i) => mk(i, 100, 5, null));
    expect(lastTimeText(perf, sets, true)).toBe(
      'Last time (Nov 26): 100×5, 100×5, 100×5, 100×5, …',
    );
  });
});

describe('Last time on the card', () => {
  afterEach(cleanup);

  it('shows last time and prefills from its first working set, skipping warm-ups', async () => {
    const { repo } = createMemoryRepository();
    await repo.putExercise(exercise);
    await repo.putWorkout({
      id: 'old',
      status: 'finished',
      routineId: null,
      startedAt: '2026-11-26T14:00:00.000Z',
      finishedAt: '2026-11-26T15:00:00.000Z',
      localDate: '2026-11-26',
      timeZone: 'America/New_York',
      pauses: [],
      updatedAt: '2026-11-26T15:00:00.000Z',
    });
    await repo.putSet(mk(0, 95, 10, null, 'warmup'));
    await repo.putSet(mk(1, 185, 8, 2));
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date('2026-12-01T10:00:00Z'),
    });
    const workout = await core.workouts.startWorkout();
    const item = await core.workouts.addExercise(workout.id, exercise.id);
    render(
      <CoreContext.Provider value={core}>
        <ExerciseCard item={item} exercise={exercise} />
      </CoreContext.Provider>,
    );
    expect(await screen.findByText('Last time (Nov 26): 185×8 RIR 2')).toBeTruthy();
    expect((screen.getByLabelText('Weight') as HTMLInputElement).value).toBe('185');
    expect((screen.getByLabelText('Reps') as HTMLInputElement).value).toBe('8');
  });
});

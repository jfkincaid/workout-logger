import { describe, expect, it } from 'vitest';
import type { Workout, WorkoutSet } from '../model/types';
import { createHistoryService } from './historyService';
import { createMemoryRepository } from './testRepo';

function workout(id: string, startedAt: string, status: Workout['status'] = 'finished'): Workout {
  return {
    id,
    status,
    routineId: null,
    startedAt,
    finishedAt: status === 'finished' ? startedAt : null,
    localDate: startedAt.slice(0, 10),
    timeZone: 'America/New_York',
    updatedAt: startedAt,
  };
}

function set(
  id: string,
  workoutId: string,
  exerciseId: string,
  order: number,
  kind: WorkoutSet['kind'] = 'working',
): WorkoutSet {
  return {
    id,
    workoutId,
    workoutExerciseId: `${workoutId}-${exerciseId}`,
    exerciseId,
    order,
    kind,
    weight: 100 + order,
    weightUnit: 'lb',
    reps: 8,
    rir: 2,
    completedAt: '2026-11-01T12:00:00.000Z',
    createdAt: '2026-11-01T12:00:00.000Z',
    updatedAt: '2026-11-01T12:00:00.000Z',
  };
}

async function setup() {
  const { repo } = createMemoryRepository();
  const history = createHistoryService({ repository: repo });
  return { repo, history };
}

describe('historyService.lastPerformance', () => {
  it('returns null when there is no history', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('cur', '2026-11-30T12:00:00.000Z', 'in_progress'));
    expect(await history.lastPerformance('squat', { beforeWorkoutId: 'cur' })).toBeNull();
  });

  it('picks the most recent finished workout that has the exercise', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('w1', '2026-11-10T12:00:00.000Z'));
    await repo.putWorkout(workout('w2', '2026-11-20T12:00:00.000Z'));
    await repo.putWorkout(workout('w3', '2026-11-25T12:00:00.000Z')); // no squat
    await repo.putWorkout(workout('cur', '2026-11-30T12:00:00.000Z', 'in_progress'));
    await repo.putSet(set('a', 'w1', 'squat', 0));
    await repo.putSet(set('b', 'w2', 'squat', 1));
    await repo.putSet(set('c', 'w2', 'squat', 0));
    await repo.putSet(set('d', 'w3', 'bench', 0));
    const perf = await history.lastPerformance('squat', { beforeWorkoutId: 'cur' });
    expect(perf?.workoutId).toBe('w2');
    expect(perf?.localDate).toBe('2026-11-20');
    expect(perf?.sets.map((s) => s.id)).toEqual(['c', 'b']);
  });

  it('keeps warm-up sets in the result (the screen leaves them out of the line)', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('w1', '2026-11-10T12:00:00.000Z'));
    await repo.putSet(set('a', 'w1', 'squat', 0, 'warmup'));
    await repo.putSet(set('b', 'w1', 'squat', 1));
    const perf = await history.lastPerformance('squat');
    expect(perf?.sets.map((s) => s.kind)).toEqual(['warmup', 'working']);
  });

  it('ignores the current workout and unfinished ones', async () => {
    const { repo, history } = await setup();
    await repo.putWorkout(workout('w1', '2026-11-10T12:00:00.000Z'));
    await repo.putWorkout(workout('cur', '2026-11-30T12:00:00.000Z', 'in_progress'));
    await repo.putSet(set('a', 'w1', 'squat', 0));
    await repo.putSet(set('b', 'cur', 'squat', 0));
    const perf = await history.lastPerformance('squat', { beforeWorkoutId: 'cur' });
    expect(perf?.workoutId).toBe('w1');
    // Nothing but the current workout has the exercise.
    expect(await history.lastPerformance('squat', { beforeWorkoutId: 'w1' })).toBeNull();
  });
});

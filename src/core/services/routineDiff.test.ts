import { beforeEach, describe, expect, it } from 'vitest';
import { createCore, type Core } from '../index';
import type { Exercise } from '../model/types';
import { isRoutineDiffEmpty } from './routineService';
import { NotFoundError } from './errors';
import { createMemoryRepository } from './testRepo';

const make = (id: string, name: string): Exercise => ({
  id,
  name,
  equipment: 'other',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

interface Ctx {
  core: Core;
  routineId: string;
  workoutId: string;
  rows: () => Promise<Array<{ id: string; exerciseId: string; routineItemId: string | null }>>;
}

async function setup(): Promise<Ctx> {
  const { repo } = createMemoryRepository();
  for (const [id, name] of [
    ['a', 'Bench'],
    ['b', 'Row'],
    ['c', 'Curl'],
    ['d', 'Squat'],
  ] as const) {
    await repo.putExercise(make(id, name));
  }
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const routine = await core.routines.create('Push Day');
  await core.routines.addItem(routine.id, 'a');
  await core.routines.addItem(routine.id, 'b');
  const items = (await core.routines.get(routine.id))!.items;
  await core.routines.setItemTargets(routine.id, items[0]!.id, {
    targetSets: 3,
    targetReps: 8,
    restSeconds: 150,
  });
  const workout = await core.workouts.startWorkout({ routineId: routine.id });
  const rows = async () =>
    (await core.repository.listWorkoutExercises(workout.id)).sort((x, y) => x.order - y.order);
  return { core, routineId: routine.id, workoutId: workout.id, rows };
}

describe('routine diff with a workout', () => {
  let c: Ctx;
  beforeEach(async () => {
    c = await setup();
  });

  it('is empty when nothing changed, even after logging sets', async () => {
    const [first] = await c.rows();
    await c.core.workouts.logSet(first!.id, { kind: 'working', weight: 200, reps: 5, rir: null });
    const diff = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId);
    expect(isRoutineDiffEmpty(diff)).toBe(true);
  });

  it('reports an added exercise', async () => {
    await c.core.workouts.addExercise(c.workoutId, 'c');
    const diff = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId);
    expect(diff.added.map((e) => e.name)).toEqual(['Curl']);
    expect(diff.removed).toEqual([]);
    expect(diff.swapped).toEqual([]);
    expect(diff.reordered).toBe(false);
  });

  it('reports a removed exercise', async () => {
    const [, second] = await c.rows();
    await c.core.workouts.removeExercise(second!.id);
    const diff = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId);
    expect(diff.removed.map((e) => e.name)).toEqual(['Row']);
    expect(diff.added).toEqual([]);
    expect(diff.reordered).toBe(false);
  });

  it('reports a swapped exercise', async () => {
    const [first] = await c.rows();
    await c.core.workouts.swapExercise(first!.id, 'd');
    const diff = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId);
    expect(diff.swapped.map((s) => [s.from.name, s.to.name])).toEqual([['Bench', 'Squat']]);
    expect(diff.added).toEqual([]);
    expect(diff.removed).toEqual([]);
  });

  it('reports a reorder, but not when an exercise is only added in between', async () => {
    await c.core.workouts.addExercise(c.workoutId, 'c', {
      afterWorkoutExerciseId: (await c.rows())[0]!.id,
    });
    expect((await c.core.routines.diffWithWorkout(c.routineId, c.workoutId)).reordered).toBe(false);
    const [first] = await c.rows();
    await c.core.workouts.moveExercise(first!.id, 'down');
    await c.core.workouts.moveExercise(first!.id, 'down');
    const diff = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId);
    expect(diff.reordered).toBe(true);
  });

  it('with ignoreOrder, a reorder gives an empty diff but an added exercise still shows', async () => {
    const [first] = await c.rows();
    await c.core.workouts.moveExercise(first!.id, 'down');
    const opts = { ignoreOrder: true };
    const reordered = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId, opts);
    expect(isRoutineDiffEmpty(reordered)).toBe(true);
    await c.core.workouts.addExercise(c.workoutId, 'd');
    const added = await c.core.routines.diffWithWorkout(c.routineId, c.workoutId, opts);
    expect(added.added.map((e) => e.name)).toEqual(['Squat']);
    expect(added.reordered).toBe(false);
  });

  it('after applying the workout, its new exercises are no longer reported as added', async () => {
    await c.core.workouts.addExercise(c.workoutId, 'c');
    await c.core.routines.applyWorkoutToRoutine(c.routineId, c.workoutId);
    expect(
      isRoutineDiffEmpty(await c.core.routines.diffWithWorkout(c.routineId, c.workoutId)),
    ).toBe(true);
  });

  it('is empty when the routine was archived or deleted meanwhile', async () => {
    await c.core.workouts.addExercise(c.workoutId, 'c');
    await c.core.routines.archive(c.routineId);
    expect(
      isRoutineDiffEmpty(await c.core.routines.diffWithWorkout(c.routineId, c.workoutId)),
    ).toBe(true);
    expect(isRoutineDiffEmpty(await c.core.routines.diffWithWorkout('gone', c.workoutId))).toBe(
      true,
    );
  });

  it('throws for a workout that does not exist', async () => {
    await expect(c.core.routines.diffWithWorkout(c.routineId, 'nope')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('applying keeps targets and rest for kept items and gives new ones none', async () => {
    const before = (await c.core.routines.get(c.routineId))!.items;
    const [first] = await c.rows();
    await c.core.workouts.swapExercise(first!.id, 'd');
    await c.core.workouts.addExercise(c.workoutId, 'c');
    const updated = await c.core.routines.applyWorkoutToRoutine(c.routineId, c.workoutId);
    expect(updated.items.map((i) => i.exerciseId)).toEqual(['d', 'b', 'c']);
    expect(updated.items.map((i) => i.order)).toEqual([0, 1, 2]);
    expect(updated.items[0]).toMatchObject({
      id: before[0]!.id,
      targetSets: 3,
      targetReps: 8,
      restSeconds: 150,
    });
    expect(updated.items[1]!.id).toBe(before[1]!.id);
    const added = updated.items[2]!;
    expect(before.map((i) => i.id)).not.toContain(added.id);
    expect(added.targetSets).toBeUndefined();
    expect(added.targetReps).toBeUndefined();
    expect(added.restSeconds).toBeUndefined();
  });

  it('applying a reorder and a removal follows the workout', async () => {
    const [first, second] = await c.rows();
    await c.core.workouts.moveExercise(second!.id, 'up');
    await c.core.workouts.removeExercise(first!.id);
    const updated = await c.core.routines.applyWorkoutToRoutine(c.routineId, c.workoutId);
    expect(updated.items.map((i) => i.exerciseId)).toEqual(['b']);
    expect(
      isRoutineDiffEmpty(await c.core.routines.diffWithWorkout(c.routineId, c.workoutId)),
    ).toBe(true);
  });

  it('applying with an order saves that order, skips unknown ids, and appends the rest', async () => {
    await c.core.workouts.addExercise(c.workoutId, 'c');
    const [first, second, third] = await c.rows();
    const ordered = await c.core.routines.applyWorkoutToRoutine(c.routineId, c.workoutId, {
      order: [third!.id, 'nope', first!.id],
    });
    expect(ordered.items.map((i) => i.exerciseId)).toEqual(['c', 'a', 'b']);
    expect(second!.exerciseId).toBe('b');
    const plain = await c.core.routines.applyWorkoutToRoutine(c.routineId, c.workoutId);
    expect(plain.items.map((i) => i.exerciseId)).toEqual(['a', 'b', 'c']);
  });
});

import { describe, expect, it } from 'vitest';
import { createCore } from '../index';
import type { Exercise } from '../model/types';
import { ActiveWorkoutExists, NotFoundError } from './errors';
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

async function setup() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(make('a', 'Bench'));
  await repo.putExercise(make('b', 'Row'));
  await repo.putExercise(make('c', 'Curl'));
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const routine = await core.routines.create('Push Day');
  await core.routines.addItem(routine.id, 'a');
  await core.routines.addItem(routine.id, 'b');
  const withItems = (await core.routines.get(routine.id))!;
  const [first, second] = withItems.items;
  await core.routines.setItemTargets(routine.id, first!.id, {
    targetSets: 3,
    targetReps: 8,
    restSeconds: 150,
  });
  return { core, repo, routineId: routine.id, first: first!, second: second! };
}

describe('startWorkout from a routine', () => {
  it('copies the items in order, names the workout and records the routine', async () => {
    const { core, routineId, first, second } = await setup();
    const w = await core.workouts.startWorkout({ routineId });
    expect(w.name).toBe('Push Day');
    expect(w.routineId).toBe(routineId);
    const rows = (await core.repository.listWorkoutExercises(w.id)).sort(
      (x, y) => x.order - y.order,
    );
    expect(rows.map((r) => [r.exerciseId, r.order, r.routineItemId])).toEqual([
      ['a', 0, first.id],
      ['b', 1, second.id],
    ]);
    expect(rows[0]!.restSeconds).toBe(150);
    expect(rows[1]!.restSeconds).toBeUndefined();
    expect(await core.workouts.effectiveRestSeconds(rows[0]!.id)).toBe(150);
  });

  it('refuses an unknown routine and starts nothing', async () => {
    const { core } = await setup();
    await expect(core.workouts.startWorkout({ routineId: 'nope' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(await core.workouts.getActive()).toBeUndefined();
  });

  it('refuses while another workout is in progress', async () => {
    const { core, routineId } = await setup();
    await core.workouts.startWorkout();
    await expect(core.workouts.startWorkout({ routineId })).rejects.toBeInstanceOf(
      ActiveWorkoutExists,
    );
  });

  it('never changes the routine when the workout is edited', async () => {
    const { core, routineId } = await setup();
    const before = structuredClone(await core.routines.get(routineId));
    const w = await core.workouts.startWorkout({ routineId });
    const rows = (await core.repository.listWorkoutExercises(w.id)).sort(
      (x, y) => x.order - y.order,
    );
    await core.workouts.addExercise(w.id, 'c');
    await core.workouts.moveExercise(rows[1]!.id, 'up');
    await core.workouts.setRestSeconds(rows[0]!.id, 30);
    await core.workouts.removeExercise(rows[0]!.id);
    await core.workouts.logSet(rows[1]!.id, { weight: 100, reps: 5, rir: null, kind: 'working' });
    await core.workouts.renameWorkout(w.id, 'Heavy day');
    await core.workouts.finishWorkout(w.id);
    expect(await core.routines.get(routineId)).toEqual(before);
  });
});

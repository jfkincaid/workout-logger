import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../core/events/eventBus';
import type { CoreEvents } from '../core/events/types';
import { createExerciseService } from '../core/services/exerciseService';
import { createSettingsService } from '../core/services/settingsService';
import { createWorkoutService } from '../core/services/workoutService';
import { WorkoutLoggerDb } from '../storage/dexie/db';
import { createDexieRepository } from '../storage/dexie/dexieRepository';

/** Runs the workout service on the real Dexie repository (in-memory fake IndexedDB). */
let dbCount = 0;

function setup() {
  const db = new WorkoutLoggerDb(`service-test-${++dbCount}`);
  const repo = createDexieRepository(db);
  const events = new EventBus<CoreEvents>();
  const names: string[] = [];
  for (const name of [
    'workout.started',
    'workout.finished',
    'workout.discarded',
    'workout.edited',
    'workoutExercise.added',
    'workoutExercise.removed',
    'workoutExercise.swapped',
    'set.logged',
    'set.edited',
    'set.deleted',
  ] as const) {
    events.on(name, () => {
      names.push(name);
    });
  }
  let now = new Date('2026-11-30T14:00:00.000Z').getTime();
  const clock = () => new Date((now += 1000));
  const settings = createSettingsService(repo);
  const exercises = createExerciseService({ repository: repo, events, clock });
  const workouts = createWorkoutService({
    repository: repo,
    settings,
    events,
    clock,
    timeZone: () => 'America/New_York',
  });
  return { db, repo, exercises, workouts, names };
}

const input = { weight: 135, reps: 8, rir: 2, kind: 'working' as const };

describe('workoutService on the real Dexie repository', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('runs a whole workout, saving every write and firing every event', async () => {
    const squat = await s.exercises.createCustom({
      name: 'Squat',
      equipment: 'barbell',
      primaryMuscle: 'quads',
    });
    const bench = await s.exercises.createCustom({
      name: 'Bench',
      equipment: 'barbell',
      primaryMuscle: 'chest',
    });
    const row = await s.exercises.createCustom({
      name: 'Row',
      equipment: 'barbell',
      primaryMuscle: 'back',
    });
    s.names.length = 0;

    const w = await s.workouts.startWorkout();
    const a = await s.workouts.addExercise(w.id, squat.id);
    const b = await s.workouts.addExercise(w.id, bench.id);
    await s.workouts.moveExercise(b.id, 'up');
    expect((await s.repo.listWorkoutExercises(w.id)).map((x) => x.id)).toEqual([b.id, a.id]);

    await s.workouts.swapExercise(b.id, row.id);
    expect((await s.repo.listWorkoutExercises(w.id))[0]?.exerciseId).toBe(row.id);

    await s.workouts.setRestSeconds(a.id, 90);
    expect(await s.workouts.effectiveRestSeconds(a.id)).toBe(90);
    await s.workouts.setRestSeconds(a.id, undefined);

    const s1 = await s.workouts.logSet(a.id, input);
    const s2 = await s.workouts.logSet(a.id, { ...input, reps: 6 });
    await s.workouts.logSet(a.id, { ...input, reps: 5 });
    const edited = await s.workouts.editSet(a.id, s2.id, { reps: 7 });
    expect(edited.reps).toBe(7);
    await s.workouts.deleteSet(a.id, s1.id);
    expect((await s.repo.listSets({ workoutExerciseId: a.id })).map((x) => x.order)).toEqual([
      0, 1,
    ]);

    await s.workouts.removeExercise(b.id);
    expect((await s.repo.listWorkoutExercises(w.id)).map((x) => [x.id, x.order])).toEqual([
      [a.id, 0],
    ]);

    await s.workouts.renameWorkout(w.id, 'Leg day');
    const done = await s.workouts.finishWorkout(w.id);
    expect(done.status).toBe('finished');
    expect((await s.repo.getWorkout(w.id))?.name).toBe('Leg day');

    // Editing a finished workout also goes through noteEdit.
    await s.workouts.logSet(a.id, input);
    await s.workouts.moveExercise(a.id, 'down');

    expect(s.names).toEqual([
      'workout.started',
      'workoutExercise.added',
      'workoutExercise.added',
      'workoutExercise.swapped',
      'set.logged',
      'set.logged',
      'set.logged',
      'set.edited',
      'set.deleted',
      'workoutExercise.removed',
      'workout.finished',
      'workout.edited',
      'set.logged',
    ]);
  });

  it('discards a workout and everything in it', async () => {
    const ex = await s.exercises.createCustom({
      name: 'Squat',
      equipment: 'barbell',
      primaryMuscle: 'quads',
    });
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.logSet(we.id, input);
    await s.workouts.discardWorkout(w.id);
    expect(await s.repo.getWorkout(w.id)).toBeUndefined();
    expect(await s.repo.listWorkoutExercises(w.id)).toEqual([]);
    expect(await s.repo.listSets({ workoutId: w.id })).toEqual([]);
  });

  it('saves the exercises in the order done on finish', async () => {
    const w = await s.workouts.startWorkout();
    const rows = [];
    for (const name of ['A', 'B', 'C']) {
      const ex = await s.exercises.createCustom({
        name,
        equipment: 'barbell',
        primaryMuscle: 'quads',
      });
      rows.push(await s.workouts.addExercise(w.id, ex.id));
    }
    const [a, b, c] = rows as [(typeof rows)[number], (typeof rows)[number], (typeof rows)[number]];
    await s.workouts.logSet(c.id, input);
    await s.workouts.logSet(a.id, input);
    await s.workouts.logSet(b.id, input);
    await s.workouts.finishWorkout(w.id);
    const saved = (await s.repo.listWorkoutExercises(w.id)).sort((x, y) => x.order - y.order);
    expect(saved.map((r) => r.id)).toEqual([c.id, a.id, b.id]);
    expect(saved.map((r) => r.order)).toEqual([0, 1, 2]);
  });

  it('keeps nothing and fires nothing when a write fails', async () => {
    const ex = await s.exercises.createCustom({
      name: 'Squat',
      equipment: 'barbell',
      primaryMuscle: 'quads',
    });
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    s.names.length = 0;
    await expect(s.workouts.logSet(we.id, { ...input, reps: -1 })).rejects.toThrow();
    await expect(s.workouts.startWorkout()).rejects.toThrow();
    expect(await s.repo.listSets({ workoutExerciseId: we.id })).toEqual([]);
    expect(s.names).toEqual([]);
  });
});

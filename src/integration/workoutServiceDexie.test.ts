import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../core/events/eventBus';
import type { CoreEvents } from '../core/events/types';
import { createExerciseService } from '../core/services/exerciseService';
import { createHistoryService } from '../core/services/historyService';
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
    'workout.paused',
    'workout.unpaused',
    'workout.discarded',
    'workout.edited',
    'workoutExercise.added',
    'workoutExercise.removed',
    'workoutExercise.swapped',
    'set.logged',
    'set.edited',
    'set.deleted',
    'piece.logged',
    'piece.edited',
    'piece.deleted',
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

  it('logs, repeats, edits and deletes cardio pieces and reads them back', async () => {
    const walk = await s.exercises.createCustom({
      name: 'Treadmill walk',
      equipment: 'machine',
      primaryMuscle: 'full_body',
    });
    await s.repo.putExercise({ ...walk, type: 'cardio' });
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, walk.id);
    s.names.length = 0;

    const piece = { distance: null, speed: 3, incline: 5, level: null, effort: null };
    const a = await s.workouts.logPiece(we.id, { ...piece, seconds: 30 });
    const b = await s.workouts.logPiece(we.id, { ...piece, seconds: 60 });
    const [c, d] = await s.workouts.repeatPieces(we.id, 2);
    await s.workouts.editPiece(we.id, b.id, { seconds: 90 });
    await s.workouts.deletePiece(we.id, a.id);
    await s.workouts.finishWorkout(w.id);

    const history = createHistoryService({ repository: s.repo });
    const detail = await history.getWorkout(w.id);
    const pieces = detail?.exercises[0]?.workoutExercise.pieces;
    expect(pieces?.map((p) => [p.id, p.order, p.seconds])).toEqual([
      [b.id, 0, 90],
      [c?.id, 1, 30],
      [d?.id, 2, 60],
    ]);
    expect(s.names).toEqual([
      'piece.logged',
      'piece.logged',
      'piece.logged',
      'piece.logged',
      'piece.edited',
      'piece.deleted',
      'workout.finished',
    ]);
  });

  it('times two cardio pieces back to back', async () => {
    const walk = await s.exercises.createCustom({
      name: 'Treadmill walk',
      equipment: 'machine',
      primaryMuscle: 'full_body',
    });
    await s.repo.putExercise({ ...walk, type: 'cardio' });
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, walk.id);
    const extras = { distance: null, speed: null, incline: null, level: null, effort: null };
    await s.workouts.startCardioTimer(we.id);
    const a = await s.workouts.stopCardioTimer(we.id, extras, { next: true });
    const b = await s.workouts.stopCardioTimer(we.id, extras);

    const detail = await createHistoryService({ repository: s.repo }).getWorkout(w.id);
    const row = detail?.exercises[0]?.workoutExercise;
    expect(row).not.toHaveProperty('timerStartedAt');
    expect(row?.pieces).toEqual([a, b]);
    expect(b.startedAt).toBe(a.completedAt);
  });

  it('starts a waiting workout with its first set', async () => {
    const squat = await s.exercises.createCustom({
      name: 'Squat',
      equipment: 'barbell',
      primaryMuscle: 'quads',
    });
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, squat.id);
    expect((await s.repo.getWorkout(w.id))?.notStarted).toBe(true);
    const set = await s.workouts.logSet(we.id, input);
    const saved = await s.repo.getWorkout(w.id);
    expect(saved).not.toHaveProperty('notStarted');
    expect(saved?.startedAt).toBe(set.createdAt);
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

describe('pausing on the real Dexie repository', () => {
  it('saves a pause, ends it by logging a set, and keeps it after Finish', async () => {
    const s = setup();
    const squat = await s.exercises.createCustom({
      name: 'Squat',
      equipment: 'barbell',
      primaryMuscle: 'quads',
    });
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, squat.id);
    await s.workouts.beginWorkout(w.id);
    await s.workouts.pauseWorkout(w.id);
    expect((await s.repo.getWorkout(w.id))?.pauses[0]).toMatchObject({ endedAt: null });
    const set = await s.workouts.logSet(we.id, input);
    const after = await s.repo.getWorkout(w.id);
    expect(after?.pauses).toHaveLength(1);
    expect(after?.pauses[0]?.endedAt).toBe(set.createdAt);
    await s.workouts.pauseWorkout(w.id);
    const done = await s.workouts.finishWorkout(w.id);
    expect(done.pauses).toHaveLength(2);
    expect(done.pauses[1]?.endedAt).toBe(done.finishedAt);
    expect(s.names).toContain('workout.paused');
    expect(s.names).toContain('workout.unpaused');
  });
});

describe('opening a version 2 database', () => {
  it('upgrades to version 3 with pauses: [] on every workout', async () => {
    const name = `upgrade-test-${++dbCount}`;
    const old = new Dexie(name);
    old.version(2).stores({
      exercises: 'id, &builtinKey, name, archived',
      routines: 'id, name, archived',
      workouts: 'id, status, localDate, startedAt',
      workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
      sets: 'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
      settings: 'key',
      pluginData: '[pluginId+key], pluginId',
      pluginMeta: 'pluginId',
      meta: 'key',
    });
    await old.table('workouts').bulkPut([
      {
        id: 'old-1',
        status: 'finished',
        routineId: null,
        startedAt: '2026-11-01T12:00:00.000Z',
        finishedAt: '2026-11-01T13:00:00.000Z',
        localDate: '2026-11-01',
        timeZone: 'America/New_York',
        updatedAt: '2026-11-01T13:00:00.000Z',
      },
      {
        id: 'old-2',
        status: 'in_progress',
        routineId: null,
        startedAt: '2026-11-02T12:00:00.000Z',
        finishedAt: null,
        localDate: '2026-11-02',
        timeZone: 'America/New_York',
        updatedAt: '2026-11-02T12:00:00.000Z',
      },
    ]);
    old.close();
    const db = new WorkoutLoggerDb(name);
    const workouts = await db.workouts.toArray();
    expect(workouts).toHaveLength(2);
    expect(workouts.every((w) => Array.isArray(w.pauses) && w.pauses.length === 0)).toBe(true);
    db.close();
  });
});

describe('opening a version 3 database', () => {
  it('opens as version 8 with its workouts unchanged', async () => {
    const name = `upgrade-test-${++dbCount}`;
    const old = new Dexie(name);
    old.version(3).stores({
      exercises: 'id, &builtinKey, name, archived',
      routines: 'id, name, archived',
      workouts: 'id, status, localDate, startedAt',
      workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
      sets: 'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
      settings: 'key',
      pluginData: '[pluginId+key], pluginId',
      pluginMeta: 'pluginId',
      meta: 'key',
    });
    const stored = {
      id: 'old-3',
      status: 'finished',
      routineId: null,
      startedAt: '2026-11-01T12:00:00.000Z',
      finishedAt: '2026-11-01T13:00:00.000Z',
      localDate: '2026-11-01',
      timeZone: 'America/New_York',
      pauses: [],
      updatedAt: '2026-11-01T13:00:00.000Z',
    };
    await old.table('workouts').put(stored);
    old.close();
    const db = new WorkoutLoggerDb(name);
    expect(await db.workouts.toArray()).toEqual([stored]);
    expect(db.verno).toBe(8);
    db.close();
  });
});

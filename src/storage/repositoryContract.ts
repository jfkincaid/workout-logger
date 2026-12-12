import { describe, expect, it } from 'vitest';
import type { Exercise, Routine, Workout, WorkoutExercise, WorkoutSet } from '../core/model/types';
import type { DataSnapshot, Repository } from './repository';

const T = '2026-01-01T10:00:00.000Z';

const exercise = (id: string, over: Partial<Exercise> = {}): Exercise => ({
  id,
  name: `Exercise ${id}`,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: T,
  updatedAt: T,
  ...over,
});

const routine = (id: string, over: Partial<Routine> = {}): Routine => ({
  id,
  name: `Routine ${id}`,
  items: [{ id: `${id}-i1`, exerciseId: 'e1', order: 0, targetSets: 3 }],
  archived: false,
  createdAt: T,
  updatedAt: T,
  ...over,
});

const workout = (id: string, over: Partial<Workout> = {}): Workout => ({
  id,
  status: 'finished',
  routineId: null,
  startedAt: T,
  finishedAt: T,
  localDate: '2026-01-01',
  timeZone: 'America/New_York',
  pauses: [],
  updatedAt: T,
  ...over,
});

const workoutExercise = (id: string, workoutId: string, order = 0): WorkoutExercise => ({
  id,
  workoutId,
  exerciseId: 'e1',
  order,
  routineItemId: null,
});

const set = (id: string, over: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id,
  workoutId: 'w1',
  workoutExerciseId: 'we1',
  exerciseId: 'e1',
  order: 0,
  kind: 'working',
  weight: 100,
  weightUnit: 'lb',
  reps: 5,
  rir: null,
  completedAt: T,
  createdAt: T,
  updatedAt: T,
  ...over,
});

const emptySnapshot = (): DataSnapshot => ({
  exercises: [],
  routines: [],
  workouts: [],
  workoutExercises: [],
  sets: [],
  settings: [],
  pluginData: [],
  pluginMeta: [],
});

/** Shared repository tests. Any storage backend must pass them (docs section 6.1). */
export function runRepositoryContract(name: string, factory: () => Promise<Repository>): void {
  describe(`${name}: repository contract`, () => {
    it('stores, updates and lists exercises, hiding archived by default', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('e1', { name: 'B' }));
      await repo.putExercise(exercise('e2', { name: 'A', archived: true }));
      expect((await repo.getExercise('e1'))?.name).toBe('B');
      expect(await repo.getExercise('nope')).toBeUndefined();
      expect((await repo.listExercises()).map((e) => e.id)).toEqual(['e1']);
      expect((await repo.listExercises({ includeArchived: true })).map((e) => e.id)).toEqual([
        'e2',
        'e1',
      ]);
      await repo.putExercise(exercise('e1', { name: 'B2' }));
      expect((await repo.getExercise('e1'))?.name).toBe('B2');
    });

    it('keeps builtinKey unique while custom exercises without it coexist', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('e1', { source: 'builtin', builtinKey: 'bench' }));
      await repo.putExercise(exercise('c1'));
      await repo.putExercise(exercise('c2'));
      expect((await repo.getExerciseByBuiltinKey('bench'))?.id).toBe('e1');
      expect(await repo.getExerciseByBuiltinKey('missing')).toBeUndefined();
      await expect(
        repo.putExercise(exercise('e9', { source: 'builtin', builtinKey: 'bench' })),
      ).rejects.toThrow();
      expect((await repo.listExercises()).length).toBe(3);
    });

    it('stores and lists routines', async () => {
      const repo = await factory();
      await repo.putRoutine(routine('r1', { name: 'B' }));
      await repo.putRoutine(routine('r2', { name: 'A', archived: true }));
      expect((await repo.getRoutine('r1'))?.items).toHaveLength(1);
      expect((await repo.listRoutines()).map((r) => r.id)).toEqual(['r1']);
      expect((await repo.listRoutines({ includeArchived: true })).map((r) => r.id)).toEqual([
        'r2',
        'r1',
      ]);
    });

    it('stores workouts and finds the active one', async () => {
      const repo = await factory();
      expect(await repo.getActiveWorkout()).toBeUndefined();
      await repo.putWorkout(workout('w1'));
      expect(await repo.getActiveWorkout()).toBeUndefined();
      await repo.putWorkout(workout('w2', { status: 'in_progress', finishedAt: null }));
      expect((await repo.getActiveWorkout())?.id).toBe('w2');
      expect((await repo.getWorkout('w1'))?.status).toBe('finished');
    });

    it('lists workouts with filters, order, limit and offset', async () => {
      const repo = await factory();
      for (const [id, day] of [
        ['w1', '01'],
        ['w2', '02'],
        ['w3', '03'],
        ['w4', '04'],
      ] as const) {
        await repo.putWorkout(
          workout(id, { localDate: `2026-01-${day}`, startedAt: `2026-01-${day}T10:00:00.000Z` }),
        );
      }
      await repo.putWorkout(
        workout('w5', {
          status: 'in_progress',
          finishedAt: null,
          localDate: '2026-01-05',
          startedAt: '2026-01-05T10:00:00.000Z',
        }),
      );
      const ids = async (q?: Parameters<Repository['listWorkouts']>[0]) =>
        (await repo.listWorkouts(q)).map((w) => w.id);
      expect(await ids()).toEqual(['w5', 'w4', 'w3', 'w2', 'w1']);
      expect(await ids({ order: 'oldest' })).toEqual(['w1', 'w2', 'w3', 'w4', 'w5']);
      expect(await ids({ status: 'in_progress' })).toEqual(['w5']);
      expect(await ids({ from: '2026-01-02', to: '2026-01-03' })).toEqual(['w3', 'w2']);
      expect(await ids({ limit: 2 })).toEqual(['w5', 'w4']);
      expect(await ids({ limit: 2, offset: 1 })).toEqual(['w4', 'w3']);
    });

    it('stores workout exercises sorted by order', async () => {
      const repo = await factory();
      await repo.putWorkoutExercise(workoutExercise('we2', 'w1', 1));
      await repo.putWorkoutExercise(workoutExercise('we1', 'w1', 0));
      await repo.putWorkoutExercise(workoutExercise('we3', 'w2', 0));
      expect((await repo.listWorkoutExercises('w1')).map((x) => x.id)).toEqual(['we1', 'we2']);
    });

    it('stores and deletes sets', async () => {
      const repo = await factory();
      await repo.putSet(set('s1'));
      await repo.putSet(set('s1', { reps: 8 }));
      expect((await repo.listSets({ workoutId: 'w1' })).map((s) => s.reps)).toEqual([8]);
      await repo.deleteSet('s1');
      expect(await repo.listSets({ workoutId: 'w1' })).toEqual([]);
    });

    it('deleting a workout also deletes its workout exercises and sets', async () => {
      const repo = await factory();
      await repo.putWorkout(workout('w1'));
      await repo.putWorkout(workout('w2'));
      await repo.putWorkoutExercise(workoutExercise('we1', 'w1'));
      await repo.putWorkoutExercise(workoutExercise('we2', 'w2'));
      await repo.putSet(set('s1'));
      await repo.putSet(set('s2', { workoutId: 'w2', workoutExerciseId: 'we2' }));
      await repo.deleteWorkout('w1');
      expect(await repo.getWorkout('w1')).toBeUndefined();
      expect(await repo.listWorkoutExercises('w1')).toEqual([]);
      expect(await repo.listSets({ workoutId: 'w1' })).toEqual([]);
      expect((await repo.listWorkoutExercises('w2')).length).toBe(1);
      expect((await repo.listSets({ workoutId: 'w2' })).length).toBe(1);
    });

    it('deleting a workout exercise also deletes its sets', async () => {
      const repo = await factory();
      await repo.putWorkoutExercise(workoutExercise('we1', 'w1', 0));
      await repo.putWorkoutExercise(workoutExercise('we2', 'w1', 1));
      await repo.putSet(set('s1'));
      await repo.putSet(set('s2', { workoutExerciseId: 'we2' }));
      await repo.deleteWorkoutExercise('we1');
      expect((await repo.listWorkoutExercises('w1')).map((x) => x.id)).toEqual(['we2']);
      expect((await repo.listSets({ workoutId: 'w1' })).map((s) => s.id)).toEqual(['s2']);
    });

    it('lists sets by exercise in date order, with range, order and limit', async () => {
      const repo = await factory();
      await repo.putSet(set('s3', { completedAt: '2026-01-03T10:00:00.000Z' }));
      await repo.putSet(set('s1', { completedAt: '2026-01-01T10:00:00.000Z' }));
      await repo.putSet(set('s2', { completedAt: '2026-01-02T10:00:00.000Z' }));
      await repo.putSet(set('x', { exerciseId: 'e2', completedAt: '2026-01-02T12:00:00.000Z' }));
      const ids = async (q: Parameters<Repository['listSets']>[0]) =>
        (await repo.listSets(q)).map((s) => s.id);
      expect(await ids({ exerciseId: 'e1' })).toEqual(['s1', 's2', 's3']);
      expect(await ids({ exerciseId: 'e1', order: 'desc' })).toEqual(['s3', 's2', 's1']);
      expect(await ids({ exerciseId: 'e1', order: 'desc', limit: 1 })).toEqual(['s3']);
      expect(
        await ids({
          exerciseId: 'e1',
          fromIso: '2026-01-02T00:00:00.000Z',
          toIso: '2026-01-02T23:59:59.999Z',
        }),
      ).toEqual(['s2']);
      expect(await ids({})).toEqual(['s1', 's2', 'x', 's3']);
    });

    it('lists sets by workout and by workout exercise, ordered within a time', async () => {
      const repo = await factory();
      await repo.putSet(set('b', { order: 1 }));
      await repo.putSet(set('a', { order: 0 }));
      await repo.putSet(set('o', { workoutId: 'w2', workoutExerciseId: 'we2' }));
      expect((await repo.listSets({ workoutId: 'w1' })).map((s) => s.id)).toEqual(['a', 'b']);
      expect((await repo.listSets({ workoutExerciseId: 'we2' })).map((s) => s.id)).toEqual(['o']);
    });

    it('stores settings, plugin data, plugin meta and meta', async () => {
      const repo = await factory();
      expect(await repo.getSetting('core.x')).toBeUndefined();
      await repo.setSetting('core.x', { a: 1 });
      expect(await repo.getSetting('core.x')).toEqual({ a: 1 });

      await repo.setPluginValue('p1', 'k2', 2);
      await repo.setPluginValue('p1', 'k1', 'one');
      await repo.setPluginValue('p2', 'k1', 'other');
      expect(await repo.getPluginValue('p1', 'k1')).toBe('one');
      expect(await repo.listPluginKeys('p1')).toEqual(['k1', 'k2']);
      await repo.deletePluginValue('p1', 'k1');
      expect(await repo.getPluginValue('p1', 'k1')).toBeUndefined();
      expect(await repo.getPluginValue('p2', 'k1')).toBe('other');

      expect(await repo.getPluginMeta('p1')).toBeUndefined();
      await repo.setPluginMeta({ pluginId: 'p1', dataVersion: 2 });
      expect(await repo.getPluginMeta('p1')).toEqual({ pluginId: 'p1', dataVersion: 2 });

      await repo.setMeta('restoreUndo', [1, 2]);
      expect(await repo.getMeta('restoreUndo')).toEqual([1, 2]);
    });

    it('counts rows', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('e1'));
      await repo.putRoutine(routine('r1'));
      await repo.putWorkout(workout('w1'));
      await repo.putSet(set('s1'));
      await repo.putSet(set('s2'));
      expect(await repo.counts()).toEqual({ exercises: 1, routines: 1, workouts: 1, sets: 2 });
    });

    it('exportAll returns every data table', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('e1'));
      await repo.setSetting('core.x', 1);
      await repo.setPluginValue('p', 'k', 1);
      await repo.setPluginMeta({ pluginId: 'p', dataVersion: 1 });
      const snap = await repo.exportAll();
      expect(snap.exercises).toHaveLength(1);
      expect(snap.settings).toEqual([{ key: 'core.x', value: 1 }]);
      expect(snap.pluginData).toHaveLength(1);
      expect(snap.pluginMeta).toHaveLength(1);
      expect(snap.sets).toEqual([]);
    });

    it('replaceAll leaves no old rows', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('old'));
      await repo.putWorkout(workout('oldw'));
      await repo.putSet(set('olds'));
      await repo.setSetting('core.old', 1);
      await repo.setPluginValue('p', 'old', 1);
      await repo.setMeta('keep', 'me');
      await repo.replaceAll({
        ...emptySnapshot(),
        exercises: [exercise('new')],
        settings: [{ key: 'core.new', value: 2 }],
      });
      expect((await repo.listExercises({ includeArchived: true })).map((e) => e.id)).toEqual([
        'new',
      ]);
      expect(await repo.listWorkouts()).toEqual([]);
      expect(await repo.listSets({})).toEqual([]);
      expect(await repo.getSetting('core.old')).toBeUndefined();
      expect(await repo.getSetting('core.new')).toBe(2);
      expect(await repo.listPluginKeys('p')).toEqual([]);
      expect(await repo.getMeta('keep')).toBe('me');
    });

    it('replaceAll round-trips with exportAll', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('e1'));
      await repo.putWorkout(workout('w1'));
      await repo.putSet(set('s1'));
      const snap = await repo.exportAll();
      await repo.replaceAll(emptySnapshot());
      expect(await repo.counts()).toEqual({ exercises: 0, routines: 0, workouts: 0, sets: 0 });
      await repo.replaceAll(snap);
      expect(await repo.exportAll()).toEqual(snap);
    });

    it('a failed replaceAll keeps the old data', async () => {
      const repo = await factory();
      await repo.putExercise(exercise('old'));
      await expect(
        repo.replaceAll({
          ...emptySnapshot(),
          exercises: [
            exercise('a', { source: 'builtin', builtinKey: 'dup' }),
            exercise('b', { source: 'builtin', builtinKey: 'dup' }),
          ],
        }),
      ).rejects.toThrow();
      expect((await repo.listExercises()).map((e) => e.id)).toEqual(['old']);
    });

    it('transaction commits all writes when fn succeeds and returns its value', async () => {
      const repo = await factory();
      const result = await repo.transaction(async () => {
        await repo.putExercise(exercise('e1'));
        await repo.putWorkout(workout('w1'));
        return 42;
      });
      expect(result).toBe(42);
      expect(await repo.getExercise('e1')).toBeDefined();
      expect(await repo.getWorkout('w1')).toBeDefined();
    });

    it('transaction rolls back every write when fn throws', async () => {
      const repo = await factory();
      await expect(
        repo.transaction(async () => {
          await repo.putExercise(exercise('e1'));
          await repo.putWorkout(workout('w1'));
          await repo.setSetting('core.x', 1);
          throw new Error('boom');
        }),
      ).rejects.toThrow('boom');
      expect(await repo.getExercise('e1')).toBeUndefined();
      expect(await repo.getWorkout('w1')).toBeUndefined();
      expect(await repo.getSetting('core.x')).toBeUndefined();
    });
  });
}

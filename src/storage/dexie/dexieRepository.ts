import type { Table } from 'dexie';
import type { Id, WorkoutSet } from '../../core/model/types';
import type { DataSnapshot, Repository, SetQuery } from '../repository';
import { WorkoutLoggerDb } from './db';

export function createDexieRepository(db: WorkoutLoggerDb = new WorkoutLoggerDb()): Repository {
  const dataTables = (): Table[] => [
    db.exercises,
    db.routines,
    db.workouts,
    db.workoutExercises,
    db.sets,
    db.settings,
    db.pluginData,
    db.pluginMeta,
  ];

  async function deleteSetsWhere(field: 'workoutId' | 'workoutExerciseId', id: Id): Promise<void> {
    await db.sets.where(field).equals(id).delete();
  }

  return {
    // The async wrapper keeps Dexie's transaction alive across the service's own awaits, including
    // ones that do no database work. Passing `fn` straight through lets the transaction commit early.
    transaction: (fn) => db.transaction('rw', db.tables, async () => fn()),

    getExercise: (id) => db.exercises.get(id),
    getExerciseByBuiltinKey: (key) => db.exercises.where('builtinKey').equals(key).first(),
    async listExercises(opts) {
      const all = await db.exercises.orderBy('name').toArray();
      return opts?.includeArchived ? all : all.filter((e) => !e.archived);
    },
    async putExercise(e) {
      await db.exercises.put(e);
    },

    getRoutine: (id) => db.routines.get(id),
    async listRoutines(opts) {
      const all = await db.routines.orderBy('name').toArray();
      return opts?.includeArchived ? all : all.filter((r) => !r.archived);
    },
    async putRoutine(r) {
      await db.routines.put(r);
    },

    getActiveWorkout: () => db.workouts.where('status').equals('in_progress').first(),
    getWorkout: (id) => db.workouts.get(id),
    async listWorkouts(q) {
      let c = db.workouts.orderBy('startedAt');
      if (q?.order !== 'oldest') c = c.reverse();
      c = c.filter(
        (w) =>
          (q?.status === undefined || w.status === q.status) &&
          (q?.from === undefined || w.localDate >= q.from) &&
          (q?.to === undefined || w.localDate <= q.to),
      );
      if (q?.offset) c = c.offset(q.offset);
      if (q?.limit !== undefined) c = c.limit(q.limit);
      return c.toArray();
    },
    async putWorkout(w) {
      await db.workouts.put(w);
    },
    deleteWorkout: (id) =>
      db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
        await deleteSetsWhere('workoutId', id);
        await db.workoutExercises.where('workoutId').equals(id).delete();
        await db.workouts.delete(id);
      }),

    async listWorkoutExercises(workoutId) {
      const rows = await db.workoutExercises.where('workoutId').equals(workoutId).toArray();
      return rows.sort((a, b) => a.order - b.order);
    },
    async putWorkoutExercise(we) {
      await db.workoutExercises.put(we);
    },
    deleteWorkoutExercise: (id) =>
      db.transaction('rw', db.workoutExercises, db.sets, async () => {
        await deleteSetsWhere('workoutExerciseId', id);
        await db.workoutExercises.delete(id);
      }),

    async listSets(q: SetQuery) {
      const matches = (s: WorkoutSet): boolean =>
        (q.workoutId === undefined || s.workoutId === q.workoutId) &&
        (q.workoutExerciseId === undefined || s.workoutExerciseId === q.workoutExerciseId) &&
        (q.exerciseId === undefined || s.exerciseId === q.exerciseId) &&
        (q.fromIso === undefined || s.completedAt >= q.fromIso) &&
        (q.toIso === undefined || s.completedAt <= q.toIso);
      const desc = q.order === 'desc';
      const byTime = (a: WorkoutSet, b: WorkoutSet): number =>
        a.completedAt < b.completedAt ? -1 : a.completedAt > b.completedAt ? 1 : a.order - b.order;

      let rows: WorkoutSet[];
      if (q.workoutExerciseId !== undefined) {
        rows = await db.sets.where('workoutExerciseId').equals(q.workoutExerciseId).toArray();
      } else if (q.workoutId !== undefined) {
        rows = await db.sets.where('workoutId').equals(q.workoutId).toArray();
      } else if (q.exerciseId !== undefined) {
        const lo = q.fromIso ?? '';
        const hi = q.toIso ?? '￿';
        rows = await db.sets
          .where('[exerciseId+completedAt]')
          .between([q.exerciseId, lo], [q.exerciseId, hi], true, true)
          .toArray();
      } else {
        rows = await db.sets.orderBy('completedAt').toArray();
      }
      rows = rows.filter(matches).sort(byTime);
      if (desc) rows.reverse();
      return q.limit === undefined ? rows : rows.slice(0, q.limit);
    },
    async putSet(s) {
      await db.sets.put(s);
    },
    async deleteSet(id) {
      await db.sets.delete(id);
    },

    async getSetting(key) {
      return (await db.settings.get(key))?.value;
    },
    async setSetting(key, value) {
      await db.settings.put({ key, value });
    },

    async getPluginValue(pluginId, key) {
      return (await db.pluginData.get([pluginId, key]))?.value;
    },
    async setPluginValue(pluginId, key, value) {
      await db.pluginData.put({ pluginId, key, value, updatedAt: new Date().toISOString() });
    },
    async deletePluginValue(pluginId, key) {
      await db.pluginData.delete([pluginId, key]);
    },
    async listPluginKeys(pluginId) {
      const rows = await db.pluginData.where('pluginId').equals(pluginId).toArray();
      return rows.map((r) => r.key).sort();
    },
    getPluginMeta: (pluginId) => db.pluginMeta.get(pluginId),
    async setPluginMeta(rec) {
      await db.pluginMeta.put(rec);
    },

    async getMeta(key) {
      return (await db.meta.get(key))?.value;
    },
    async setMeta(key, value) {
      await db.meta.put({ key, value });
    },

    async exportAll(): Promise<DataSnapshot> {
      return db.transaction('r', dataTables(), async () => ({
        exercises: await db.exercises.toArray(),
        routines: await db.routines.toArray(),
        workouts: await db.workouts.toArray(),
        workoutExercises: await db.workoutExercises.toArray(),
        sets: await db.sets.toArray(),
        settings: await db.settings.toArray(),
        pluginData: await db.pluginData.toArray(),
        pluginMeta: await db.pluginMeta.toArray(),
      }));
    },
    replaceAll: (snapshot) =>
      db.transaction('rw', dataTables(), async () => {
        for (const t of dataTables()) await t.clear();
        await db.exercises.bulkPut(snapshot.exercises);
        await db.routines.bulkPut(snapshot.routines);
        await db.workouts.bulkPut(snapshot.workouts);
        await db.workoutExercises.bulkPut(snapshot.workoutExercises);
        await db.sets.bulkPut(snapshot.sets);
        await db.settings.bulkPut(snapshot.settings);
        await db.pluginData.bulkPut(snapshot.pluginData);
        await db.pluginMeta.bulkPut(snapshot.pluginMeta);
      }),
    async counts() {
      const [exercises, routines, workouts, sets] = await Promise.all([
        db.exercises.count(),
        db.routines.count(),
        db.workouts.count(),
        db.sets.count(),
      ]);
      return { exercises, routines, workouts, sets };
    },
  };
}

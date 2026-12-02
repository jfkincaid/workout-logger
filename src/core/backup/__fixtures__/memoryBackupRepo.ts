import type { DataSnapshot, Repository } from '../../../storage/repository';
import type { Workout } from '../../model/types';

type BackupRepo = Pick<
  Repository,
  | 'exportAll'
  | 'replaceAll'
  | 'getMeta'
  | 'setMeta'
  | 'transaction'
  | 'counts'
  | 'getActiveWorkout'
  | 'getSetting'
  | 'setSetting'
>;

const empty = (): DataSnapshot => ({
  exercises: [],
  routines: [],
  workouts: [],
  workoutExercises: [],
  sets: [],
  settings: [],
  pluginData: [],
  pluginMeta: [],
});

/** A small in-memory repository for backup tests (the core may not import Dexie). */
export function createMemoryBackupRepo(initial?: DataSnapshot) {
  let data: DataSnapshot = structuredClone(initial ?? empty());
  let meta = new Map<string, unknown>();
  const hooks = { failReplace: false };

  const repo: BackupRepo = {
    async transaction(fn) {
      const savedData = structuredClone(data);
      const savedMeta = new Map(meta);
      try {
        return await fn();
      } catch (error) {
        data = savedData;
        meta = savedMeta;
        throw error;
      }
    },
    exportAll: async () => structuredClone(data),
    async replaceAll(snapshot) {
      if (hooks.failReplace) throw new Error('disk full');
      data = structuredClone(snapshot);
    },
    getMeta: async (key) => meta.get(key),
    setMeta: async (key, value) => void meta.set(key, structuredClone(value)),
    counts: async () => ({
      exercises: data.exercises.length,
      routines: data.routines.length,
      workouts: data.workouts.length,
      sets: data.sets.length,
    }),
    getActiveWorkout: async (): Promise<Workout | undefined> =>
      data.workouts.find((w) => w.status === 'in_progress'),
    getSetting: async (key) => data.settings.find((s) => s.key === key)?.value,
    async setSetting(key, value) {
      data.settings = [...data.settings.filter((s) => s.key !== key), { key, value }];
    },
  };
  return { repo, hooks, meta: () => meta };
}

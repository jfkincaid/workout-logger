import type { Repository } from '../../storage/repository';
import type { Exercise, Routine, Workout, WorkoutExercise, WorkoutSet } from '../model/types';

/** An in-memory stand-in for the repository, for service tests only (the core may not import Dexie). */
export function createMemoryRepository() {
  const state = {
    exercises: new Map<string, Exercise>(),
    routines: new Map<string, Routine>(),
    workouts: new Map<string, Workout>(),
    workoutExercises: new Map<string, WorkoutExercise>(),
    sets: new Map<string, WorkoutSet>(),
    settings: new Map<string, unknown>(),
  };
  const hooks = { failPutSet: false };

  const repo = {
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      const saved = {
        exercises: new Map(state.exercises),
        routines: new Map(state.routines),
        workouts: new Map(state.workouts),
        workoutExercises: new Map(state.workoutExercises),
        sets: new Map(state.sets),
      };
      try {
        return await fn();
      } catch (error) {
        state.exercises = saved.exercises;
        state.routines = saved.routines;
        state.workouts = saved.workouts;
        state.workoutExercises = saved.workoutExercises;
        state.sets = saved.sets;
        throw error;
      }
    },
    getExercise: async (id: string) => state.exercises.get(id),
    listExercises: async (opts?: { includeArchived?: boolean }) =>
      [...state.exercises.values()].filter((e) => opts?.includeArchived || !e.archived),
    putExercise: async (e: Exercise) => void state.exercises.set(e.id, { ...e }),
    getRoutine: async (id: string) => state.routines.get(id),
    listRoutines: async (opts?: { includeArchived?: boolean }) =>
      [...state.routines.values()].filter((r) => opts?.includeArchived || !r.archived),
    putRoutine: async (r: Routine) => void state.routines.set(r.id, { ...r }),
    getActiveWorkout: async () =>
      [...state.workouts.values()].find((w) => w.status === 'in_progress'),
    getWorkout: async (id: string) => state.workouts.get(id),
    listWorkouts: async (q?: { status?: string }) =>
      [...state.workouts.values()]
        .filter((w) => !q?.status || w.status === q.status)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    putWorkout: async (w: Workout) => void state.workouts.set(w.id, { ...w }),
    deleteWorkout: async (id: string) => {
      state.workouts.delete(id);
      for (const we of [...state.workoutExercises.values()]) {
        if (we.workoutId === id) {
          state.workoutExercises.delete(we.id);
        }
      }
      for (const s of [...state.sets.values()]) if (s.workoutId === id) state.sets.delete(s.id);
    },
    listWorkoutExercises: async (workoutId: string) =>
      [...state.workoutExercises.values()]
        .filter((we) => we.workoutId === workoutId)
        .sort((a, b) => a.order - b.order),
    putWorkoutExercise: async (we: WorkoutExercise) =>
      void state.workoutExercises.set(we.id, { ...we }),
    deleteWorkoutExercise: async (id: string) => {
      state.workoutExercises.delete(id);
      for (const s of [...state.sets.values()])
        if (s.workoutExerciseId === id) state.sets.delete(s.id);
    },
    listSets: async (q: { workoutExerciseId?: string }) =>
      [...state.sets.values()]
        .filter(
          (s) => q.workoutExerciseId === undefined || s.workoutExerciseId === q.workoutExerciseId,
        )
        .sort((a, b) => a.order - b.order),
    putSet: async (s: WorkoutSet) => {
      if (hooks.failPutSet) throw new Error('disk full');
      state.sets.set(s.id, { ...s });
    },
    deleteSet: async (id: string) => void state.sets.delete(id),
    getSetting: async (key: string) => state.settings.get(key),
    setSetting: async (key: string, value: unknown) => void state.settings.set(key, value),
  } satisfies Partial<Repository>;

  return { repo, state, hooks };
}

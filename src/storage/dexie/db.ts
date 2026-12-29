import Dexie, { type EntityTable } from 'dexie';
import type {
  Exercise,
  MetaRecord,
  PluginDataRecord,
  PluginMetaRecord,
  Routine,
  SettingRecord,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../../core/model/types';

/** Database name is specific to this app: all GitHub Pages sites share one browser origin. */
export const DB_NAME = 'workout-logger';

export class WorkoutLoggerDb extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  routines!: EntityTable<Routine, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  workoutExercises!: EntityTable<WorkoutExercise, 'id'>;
  sets!: EntityTable<WorkoutSet, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;
  pluginData!: Dexie.Table<PluginDataRecord, [string, string]>;
  pluginMeta!: EntityTable<PluginMetaRecord, 'pluginId'>;
  meta!: EntityTable<MetaRecord, 'key'>;

  constructor(name: string = DB_NAME) {
    super(name);
    // Keep the highest version number equal to DATA_SCHEMA_VERSION (docs section 6.4).
    this.version(1).stores({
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
    // Version 2 adds optional exercise fields only: absent already means the defaults, so no upgrade step.
    this.version(2).stores({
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
    // Version 3 adds `pauses` to workouts (fix 18b): every existing workout gets none.
    this.version(3)
      .stores({
        exercises: 'id, &builtinKey, name, archived',
        routines: 'id, name, archived',
        workouts: 'id, status, localDate, startedAt',
        workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
        sets: 'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
        settings: 'key',
        pluginData: '[pluginId+key], pluginId',
        pluginMeta: 'pluginId',
        meta: 'key',
      })
      .upgrade((tx) =>
        tx
          .table('workouts')
          .toCollection()
          .modify((workout: { pauses?: unknown[] }) => {
            workout.pauses = [];
          }),
      );
    // Version 4 adds optional `sessionEffort` and `sessionEffortAt` to workouts (fix 18e): absent already means not rated, so no upgrade step.
    this.version(4).stores({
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
    // Version 5 adds optional cardio fields (task 42): absent already means strength and no pieces, so no upgrade step.
    this.version(5).stores({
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
    // Version 6 adds optional cardio timer fields (task 50): absent means no timer and typed in, so no upgrade step.
    this.version(6).stores({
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
    // Version 7 adds optional `notStarted` to workouts (fix 18h): absent means started, so every existing workout is unchanged.
    this.version(7).stores({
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
    // Version 8 adds optional `cardioStyle` to exercises (fix 43b): absent means time and distance, so every existing exercise is unchanged.
    this.version(8).stores({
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
  }
}

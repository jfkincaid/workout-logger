import type {
  Exercise,
  Id,
  IsoDateTime,
  LocalDate,
  PluginDataRecord,
  PluginMetaRecord,
  Routine,
  SettingRecord,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  WorkoutStatus,
} from '../core/model/types';

export interface DataSnapshot {
  exercises: Exercise[];
  routines: Routine[];
  workouts: Workout[];
  workoutExercises: WorkoutExercise[];
  sets: WorkoutSet[];
  settings: SettingRecord[];
  pluginData: PluginDataRecord[];
  pluginMeta: PluginMetaRecord[];
}

export interface WorkoutQuery {
  from?: LocalDate;
  to?: LocalDate;
  status?: WorkoutStatus;
  order?: 'newest' | 'oldest';
  limit?: number;
  offset?: number;
}

export interface SetQuery {
  workoutId?: Id;
  workoutExerciseId?: Id;
  exerciseId?: Id;
  fromIso?: IsoDateTime;
  toIso?: IsoDateTime;
  order?: 'asc' | 'desc';
  limit?: number;
}

/**
 * The only way the rest of the app reads and writes stored data (docs section 6.1).
 * It holds no business rules: services check limits, ordering and the single active workout.
 */
export interface Repository {
  /** All-or-nothing across tables: if `fn` throws, nothing it wrote is kept. */
  transaction<T>(fn: () => Promise<T>): Promise<T>;

  getExercise(id: Id): Promise<Exercise | undefined>;
  getExerciseByBuiltinKey(key: string): Promise<Exercise | undefined>;
  listExercises(opts?: { includeArchived?: boolean }): Promise<Exercise[]>;
  putExercise(e: Exercise): Promise<void>;

  getRoutine(id: Id): Promise<Routine | undefined>;
  listRoutines(opts?: { includeArchived?: boolean }): Promise<Routine[]>;
  putRoutine(r: Routine): Promise<void>;

  getActiveWorkout(): Promise<Workout | undefined>;
  getWorkout(id: Id): Promise<Workout | undefined>;
  listWorkouts(q?: WorkoutQuery): Promise<Workout[]>;
  putWorkout(w: Workout): Promise<void>;
  /** Also deletes its workout exercises and sets. */
  deleteWorkout(id: Id): Promise<void>;

  /** Sorted by order. */
  listWorkoutExercises(workoutId: Id): Promise<WorkoutExercise[]>;
  putWorkoutExercise(we: WorkoutExercise): Promise<void>;
  /** Also deletes its sets. */
  deleteWorkoutExercise(id: Id): Promise<void>;

  /** Sorted by completedAt (then order); `order` defaults to 'asc'. */
  listSets(q: SetQuery): Promise<WorkoutSet[]>;
  putSet(s: WorkoutSet): Promise<void>;
  deleteSet(id: Id): Promise<void>;

  getSetting(key: string): Promise<unknown>;
  setSetting(key: string, value: unknown): Promise<void>;

  getPluginValue(pluginId: string, key: string): Promise<unknown>;
  setPluginValue(pluginId: string, key: string, value: unknown): Promise<void>;
  deletePluginValue(pluginId: string, key: string): Promise<void>;
  listPluginKeys(pluginId: string): Promise<string[]>;
  getPluginMeta(pluginId: string): Promise<PluginMetaRecord | undefined>;
  setPluginMeta(rec: PluginMetaRecord): Promise<void>;

  getMeta(key: string): Promise<unknown>;
  setMeta(key: string, value: unknown): Promise<void>;

  exportAll(): Promise<DataSnapshot>;
  /** One transaction: clears every data table, then inserts. Leaves `meta` alone. */
  replaceAll(snapshot: DataSnapshot): Promise<void>;
  counts(): Promise<{ exercises: number; routines: number; workouts: number; sets: number }>;
}

export type Id = string; // UUID
export type IsoDateTime = string; // ISO 8601 UTC
export type LocalDate = string; // YYYY-MM-DD in the device time zone

export type WeightUnit = 'lb' | 'kg';
export type SetKind = 'warmup' | 'working';
/** What the weight box means: the whole load ('total') or one dumbbell, stack or side ('each'). */
export type WeightMeans = 'total' | 'each';
/** Both sides together ('bilateral') or one side at a time ('unilateral', reps per side). */
export type Sides = 'bilateral' | 'unilateral';

export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'smith'
  | 'kettlebell'
  | 'bodyweight'
  | 'band'
  | 'other';

export type Muscle =
  | 'chest'
  | 'back'
  | 'lats'
  | 'traps'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'lower_back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'abductors'
  | 'calves'
  | 'full_body'
  | 'other';

export interface Exercise {
  id: Id;
  name: string; // e.g. "Bench Press (Barbell)"
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  weightMeans?: WeightMeans; // absent = 'total'; 'each' = one dumbbell, stack or side
  sides?: Sides; // absent = 'bilateral'; 'unilateral' = one side at a time, reps per side
  source: 'builtin' | 'custom';
  builtinKey?: string; // stable key from exercises.json, e.g. "bench-press-barbell"; builtin only
  archived: boolean;
  notes?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface RoutineItem {
  id: Id;
  exerciseId: Id;
  order: number; // 0-based position
  targetSets?: number; // shown as a hint, e.g. "3 × 8"
  targetReps?: number;
  restSeconds?: number; // overrides the default rest
  notes?: string;
}

export interface Routine {
  id: Id;
  name: string; // e.g. "Push Day"
  items: RoutineItem[]; // kept sorted by order
  archived: boolean;
  notes?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export type WorkoutStatus = 'in_progress' | 'finished';

export interface WorkoutPause {
  startedAt: IsoDateTime;
  endedAt: IsoDateTime | null; // null while the workout is paused
  reason: 'paused' | 'reopened'; // 'reopened' is written by fix 18d
}

export interface Workout {
  id: Id;
  status: WorkoutStatus;
  name?: string; // routine name at start, or user-entered
  routineId: Id | null; // routine it started from, if any
  startedAt: IsoDateTime;
  finishedAt: IsoDateTime | null;
  localDate: LocalDate;
  timeZone: string; // IANA zone at start, e.g. "America/New_York"
  notes?: string;
  pauses: WorkoutPause[]; // oldest first, never overlapping; [] when never paused
  sessionEffort?: number; // 0 to 10, whole numbers, how hard the whole workout was (fix 18e); absent = not rated
  sessionEffortAt?: IsoDateTime; // when that number was given; present exactly when sessionEffort is
  updatedAt: IsoDateTime;
}

export interface WorkoutExercise {
  id: Id;
  workoutId: Id;
  exerciseId: Id;
  order: number;
  routineItemId: Id | null; // set when it came from a routine item
  restSeconds?: number; // overrides the default rest for this workout
  notes?: string;
}

export interface WorkoutSet {
  id: Id;
  workoutId: Id;
  workoutExerciseId: Id;
  exerciseId: Id; // copy of the parent's exerciseId, for fast history queries
  order: number; // 0-based within the workout exercise
  kind: SetKind;
  weight: number; // >= 0; for bodyweight exercises this is added load
  weightUnit: WeightUnit; // 'lb' for everything logged in version 1
  reps: number; // integer >= 0
  rir: number | null; // integer 0-10; null = not recorded
  notes?: string;
  completedAt: IsoDateTime; // when it was logged (editable for past workouts)
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface SettingRecord {
  key: string;
  value: unknown;
} // keys "core.*" or "plugin.<id>.*"
export interface PluginDataRecord {
  pluginId: string;
  key: string;
  value: unknown;
  updatedAt: IsoDateTime;
}
export interface PluginMetaRecord {
  pluginId: string;
  dataVersion: number;
}
export interface MetaRecord {
  key: string;
  value: unknown;
} // e.g. "restoreUndo"

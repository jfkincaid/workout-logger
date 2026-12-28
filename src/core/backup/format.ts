import { z } from 'zod';
import type { DataSnapshot } from '../../storage/repository';
import type { IsoDateTime } from '../model/types';
import {
  DISTANCE_MAX,
  DISTANCE_MIN,
  EFFORT_MAX,
  EFFORT_MIN,
  INCLINE_MAX,
  INCLINE_MIN,
  LEVEL_MAX,
  LEVEL_MIN,
  PIECE_SECONDS_MAX,
  PIECE_SECONDS_MIN,
  SPEED_MAX,
  SPEED_MIN,
} from '../model/validation';

export const BACKUP_FORMAT = 'workout-logger-backup';

/** The backup file (docs section 6.3). `data` holds every table except meta. */
export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  appVersion: string;
  exportedAt: IsoDateTime;
  data: DataSnapshot;
}

const equipment = z.enum([
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'smith',
  'kettlebell',
  'bodyweight',
  'band',
  'other',
]);
const muscle = z.enum([
  'chest',
  'back',
  'lats',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
  'full_body',
  'other',
]);

const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  equipment,
  primaryMuscle: muscle,
  secondaryMuscles: z.array(muscle),
  weightMeans: z.enum(['total', 'each']).optional(),
  sides: z.enum(['bilateral', 'unilateral']).optional(),
  type: z.enum(['strength', 'cardio']).optional(),
  cardioSettings: z.array(z.enum(['speed', 'incline', 'level'])).optional(),
  source: z.enum(['builtin', 'custom']),
  builtinKey: z.string().optional(),
  archived: z.boolean(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const routineItemSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  order: z.number().int().min(0),
  targetSets: z.number().optional(),
  targetReps: z.number().optional(),
  restSeconds: z.number().optional(),
  notes: z.string().optional(),
});

const routineSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  items: z.array(routineItemSchema),
  archived: z.boolean(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const pauseSchema = z.object({
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  reason: z.enum(['paused', 'reopened']),
});

const workoutSchema = z
  .object({
    id: z.string().min(1),
    status: z.enum(['in_progress', 'finished']),
    name: z.string().optional(),
    routineId: z.string().nullable(),
    startedAt: z.string(),
    finishedAt: z.string().nullable(),
    localDate: z.string(),
    timeZone: z.string(),
    notes: z.string().optional(),
    pauses: z.array(pauseSchema),
    notStarted: z.literal(true).optional(),
    sessionEffort: z.number().int().min(0).max(10).optional(),
    sessionEffortAt: z.string().optional(),
    updatedAt: z.string(),
  })
  .refine((w) => (w.sessionEffort === undefined) === (w.sessionEffortAt === undefined), {
    message: 'sessionEffort and sessionEffortAt go together',
  });

const pieceSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(0),
  seconds: z.number().int().min(PIECE_SECONDS_MIN).max(PIECE_SECONDS_MAX),
  distance: z.number().min(DISTANCE_MIN).max(DISTANCE_MAX).nullable(),
  distanceUnit: z.enum(['mi', 'km']),
  speed: z.number().min(SPEED_MIN).max(SPEED_MAX).nullable(),
  incline: z.number().min(INCLINE_MIN).max(INCLINE_MAX).nullable(),
  level: z.number().min(LEVEL_MIN).max(LEVEL_MAX).nullable(),
  effort: z.number().int().min(EFFORT_MIN).max(EFFORT_MAX).nullable(),
  startedAt: z.string().optional(),
  completedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const workoutExerciseSchema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  exerciseId: z.string().min(1),
  order: z.number().int().min(0),
  routineItemId: z.string().nullable(),
  restSeconds: z.number().optional(),
  notes: z.string().optional(),
  pieces: z.array(pieceSchema).optional(),
  timerStartedAt: z.string().optional(),
});

const setSchema = z.object({
  id: z.string().min(1),
  workoutId: z.string().min(1),
  workoutExerciseId: z.string().min(1),
  exerciseId: z.string().min(1),
  order: z.number().int().min(0),
  kind: z.enum(['warmup', 'working']),
  weight: z.number().min(0),
  weightUnit: z.enum(['lb', 'kg']),
  reps: z.number().int().min(0),
  rir: z.number().int().min(0).max(10).nullable(),
  notes: z.string().optional(),
  completedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const settingSchema = z.object({ key: z.string(), value: z.unknown() });
const pluginDataSchema = z.object({
  pluginId: z.string(),
  key: z.string(),
  value: z.unknown(),
  updatedAt: z.string(),
});
const pluginMetaSchema = z.object({ pluginId: z.string(), dataVersion: z.number().int() });

export const dataSnapshotSchema = z.object({
  exercises: z.array(exerciseSchema),
  routines: z.array(routineSchema),
  workouts: z.array(workoutSchema),
  workoutExercises: z.array(workoutExerciseSchema),
  sets: z.array(setSchema),
  settings: z.array(settingSchema),
  pluginData: z.array(pluginDataSchema),
  pluginMeta: z.array(pluginMetaSchema),
});

/** The schema for the current data version. Migrations (migrate.ts) bring older files up to it. */
export const backupFileSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int().min(1),
  appVersion: z.string(),
  exportedAt: z.string(),
  data: dataSnapshotSchema,
});

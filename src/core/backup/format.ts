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

// Limits on what a backup may hold. Names get a margin over the app's 80 so older files stay safe.
const ID_MAX = 100;
const NAME_TEXT_MAX = 200;
const NOTES_MAX = 20_000;
const APP_VERSION_MAX = 40;
const KEY_MAX = 200;

const isRealDate = (v: string): boolean => Number.isFinite(Date.parse(v));
const isTimeZone = (v: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v });
    return true;
  } catch {
    return false;
  }
};

const isoDateTime = z
  .string()
  .max(40)
  .regex(/^\d{4}-\d{2}-\d{2}T/)
  .refine(isRealDate);
const localDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => isRealDate(`${v}T12:00:00Z`));
const timeZone = z.string().max(64).refine(isTimeZone);
const id = z.string().min(1).max(ID_MAX);
const name = z.string().max(NAME_TEXT_MAX);
const notes = z.string().max(NOTES_MAX);
const key = z.string().max(KEY_MAX);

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
  id,
  name,
  equipment,
  primaryMuscle: muscle,
  secondaryMuscles: z.array(muscle),
  weightMeans: z.enum(['total', 'each']).optional(),
  sides: z.enum(['bilateral', 'unilateral']).optional(),
  type: z.enum(['strength', 'cardio']).optional(),
  cardioSettings: z.array(z.enum(['speed', 'incline', 'level'])).optional(),
  cardioStyle: z.literal('rounds').optional(),
  source: z.enum(['builtin', 'custom']),
  builtinKey: name.optional(),
  archived: z.boolean(),
  notes: notes.optional(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});

const routineItemSchema = z.object({
  id,
  exerciseId: id,
  order: z.number().int().min(0),
  targetSets: z.number().optional(),
  targetReps: z.number().optional(),
  restSeconds: z.number().optional(),
  notes: notes.optional(),
});

const routineSchema = z.object({
  id,
  name,
  items: z.array(routineItemSchema),
  archived: z.boolean(),
  notes: notes.optional(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});

const pauseSchema = z.object({
  startedAt: isoDateTime,
  endedAt: isoDateTime.nullable(),
  reason: z.enum(['paused', 'reopened']),
});

const workoutSchema = z
  .object({
    id,
    status: z.enum(['in_progress', 'finished']),
    name: name.optional(),
    routineId: id.nullable(),
    startedAt: isoDateTime,
    finishedAt: isoDateTime.nullable(),
    localDate,
    timeZone,
    notes: notes.optional(),
    pauses: z.array(pauseSchema),
    notStarted: z.literal(true).optional(),
    sessionEffort: z.number().int().min(0).max(10).optional(),
    sessionEffortAt: isoDateTime.optional(),
    updatedAt: isoDateTime,
  })
  .refine((w) => (w.sessionEffort === undefined) === (w.sessionEffortAt === undefined), {
    message: 'sessionEffort and sessionEffortAt go together',
  });

const pieceSchema = z.object({
  id,
  order: z.number().int().min(0),
  seconds: z.number().int().min(PIECE_SECONDS_MIN).max(PIECE_SECONDS_MAX),
  distance: z.number().min(DISTANCE_MIN).max(DISTANCE_MAX).nullable(),
  distanceUnit: z.enum(['mi', 'km']),
  speed: z.number().min(SPEED_MIN).max(SPEED_MAX).nullable(),
  incline: z.number().min(INCLINE_MIN).max(INCLINE_MAX).nullable(),
  level: z.number().min(LEVEL_MIN).max(LEVEL_MAX).nullable(),
  effort: z.number().int().min(EFFORT_MIN).max(EFFORT_MAX).nullable(),
  startedAt: isoDateTime.optional(),
  completedAt: isoDateTime,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});

const workoutExerciseSchema = z.object({
  id,
  workoutId: id,
  exerciseId: id,
  order: z.number().int().min(0),
  routineItemId: id.nullable(),
  restSeconds: z.number().optional(),
  notes: notes.optional(),
  pieces: z.array(pieceSchema).optional(),
  timerStartedAt: isoDateTime.optional(),
});

const setSchema = z.object({
  id,
  workoutId: id,
  workoutExerciseId: id,
  exerciseId: id,
  order: z.number().int().min(0),
  kind: z.enum(['warmup', 'working']),
  weight: z.number().min(0),
  weightUnit: z.enum(['lb', 'kg']),
  reps: z.number().int().min(0),
  rir: z.number().int().min(0).max(10).nullable(),
  notes: notes.optional(),
  completedAt: isoDateTime,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});

const settingSchema = z.object({ key, value: z.unknown() });
const pluginDataSchema = z.object({
  pluginId: z.string(),
  key,
  value: z.unknown(),
  updatedAt: isoDateTime,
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
  appVersion: z.string().max(APP_VERSION_MAX),
  exportedAt: isoDateTime,
  data: dataSnapshotSchema,
});

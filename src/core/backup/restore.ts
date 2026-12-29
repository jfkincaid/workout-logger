import type { DataSnapshot, Repository } from '../../storage/repository';
import { DATA_SCHEMA_VERSION } from '../model/schema';
import { NOT_A_BACKUP, RestoreError, TOO_NEW } from './errors';
import { backupFileSchema, BACKUP_FORMAT, type BackupFile } from './format';
import { migrateBackup, type RawBackup } from './migrate';

export { RestoreError } from './errors';

export interface Counts {
  exercises: number;
  routines: number;
  workouts: number;
  sets: number;
}

export interface ParsedBackup {
  file: BackupFile;
  counts: Counts;
}

export const countsOf = (d: DataSnapshot): Counts => ({
  exercises: d.exercises.length,
  routines: d.routines.length,
  workouts: d.workouts.length,
  sets: d.sets.length,
});

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const hasDuplicateId = (rows: readonly { id: string }[]): boolean =>
  new Set(rows.map((r) => r.id)).size !== rows.length;

/** Ids must be unique in each table, among one routine's items and one exercise's pieces. */
const hasDuplicates = (d: DataSnapshot): boolean =>
  [d.exercises, d.routines, d.workouts, d.workoutExercises, d.sets].some(hasDuplicateId) ||
  d.routines.some((r) => hasDuplicateId(r.items)) ||
  d.workoutExercises.some((we) => hasDuplicateId(we.pieces ?? []));

/**
 * Every set, workout exercise and routine item must point at something that exists, and sets,
 * pieces, timers and cardio settings must match the exercise's type. A workout that hasn't
 * started is in progress, never paused, and has nothing logged or timing.
 */
export function referenceProblem(d: DataSnapshot): string | null {
  if (hasDuplicates(d)) return 'duplicate';
  const exercises = new Set(d.exercises.map((e) => e.id));
  const cardio = new Set(d.exercises.filter((e) => e.type === 'cardio').map((e) => e.id));
  if (d.exercises.some((e) => (e.cardioSettings || e.cardioStyle) && !cardio.has(e.id))) {
    return 'cardio';
  }
  const workouts = new Set(d.workouts.map((w) => w.id));
  const finished = new Set(d.workouts.filter((w) => w.status === 'finished').map((w) => w.id));
  const timed = new Set<string>(); // workouts with a running timer
  const waiting = new Set(d.workouts.filter((w) => w.notStarted).map((w) => w.id));
  if (d.workouts.some((w) => w.notStarted && (finished.has(w.id) || w.pauses.length > 0))) {
    return 'workout';
  }
  const workoutExercises = new Set(d.workoutExercises.map((we) => we.id));
  for (const we of d.workoutExercises) {
    if (!workouts.has(we.workoutId) || !exercises.has(we.exerciseId)) return 'workout exercise';
    if (we.pieces?.length && !cardio.has(we.exerciseId)) return 'cardio';
    if (waiting.has(we.workoutId) && (we.pieces?.length || we.timerStartedAt !== undefined)) {
      return 'workout';
    }
    if (we.timerStartedAt !== undefined) {
      // One running timer per workout, on a cardio exercise, only while the workout is in progress.
      if (!cardio.has(we.exerciseId) || finished.has(we.workoutId) || timed.has(we.workoutId)) {
        return 'cardio';
      }
      timed.add(we.workoutId);
    }
  }
  for (const s of d.sets) {
    if (!workouts.has(s.workoutId) || !workoutExercises.has(s.workoutExerciseId)) return 'set';
    if (!exercises.has(s.exerciseId)) return 'set';
    if (cardio.has(s.exerciseId)) return 'cardio';
    if (waiting.has(s.workoutId)) return 'workout';
  }
  for (const r of d.routines) {
    for (const item of r.items) if (!exercises.has(item.exerciseId)) return 'routine';
  }
  return null;
}

/** Steps 1 to 5 of docs section 6.3. Throws RestoreError; changes nothing. */
export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new RestoreError(NOT_A_BACKUP);
  }
  if (!isObject(json) || json.format !== BACKUP_FORMAT) throw new RestoreError(NOT_A_BACKUP);
  const version = json.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new RestoreError(NOT_A_BACKUP);
  }
  if (version > DATA_SCHEMA_VERSION) throw new RestoreError(TOO_NEW);

  let migrated: RawBackup;
  try {
    migrated = migrateBackup(json as RawBackup);
  } catch {
    throw new RestoreError("This backup couldn't be read. Nothing was changed.");
  }
  const parsed = backupFileSchema.safeParse(migrated);
  if (!parsed.success) {
    throw new RestoreError("This backup file is damaged, so it wasn't used. Nothing was changed.");
  }
  const file = parsed.data as BackupFile;
  if (referenceProblem(file.data)) {
    throw new RestoreError(
      'This backup file is damaged: some records point at things that are missing. Nothing was changed.',
    );
  }
  return { file, counts: countsOf(file.data) };
}

export const RESTORE_UNDO_KEY = 'restoreUndo';

export interface UndoRecord {
  savedAt: string;
  schemaVersion: number;
  data: DataSnapshot;
}

type RestoreRepo = Pick<
  Repository,
  'exportAll' | 'replaceAll' | 'getMeta' | 'setMeta' | 'transaction' | 'counts' | 'getActiveWorkout'
>;

/** Steps 7 and 8: save an undo copy, then replace everything in one transaction. */
export async function applyRestore(
  repo: RestoreRepo,
  file: BackupFile,
  savedAt: string,
): Promise<void> {
  await repo.transaction(async () => {
    const undo: UndoRecord = {
      savedAt,
      schemaVersion: DATA_SCHEMA_VERSION,
      data: await repo.exportAll(),
    };
    await repo.setMeta(RESTORE_UNDO_KEY, undo);
    await repo.replaceAll(file.data);
  });
}

function isUndoRecord(v: unknown): v is UndoRecord {
  return isObject(v) && isObject(v.data) && typeof v.schemaVersion === 'number';
}

export async function readUndo(repo: Pick<Repository, 'getMeta'>): Promise<UndoRecord | null> {
  const v = await repo.getMeta(RESTORE_UNDO_KEY);
  return isUndoRecord(v) ? v : null;
}

/** Puts the saved copy back, then deletes it (null counts as deleted). */
export async function applyUndo(repo: RestoreRepo): Promise<void> {
  const undo = await readUndo(repo);
  if (!undo) throw new RestoreError('There is no restore to undo.');
  let migrated: RawBackup;
  try {
    if (undo.schemaVersion > DATA_SCHEMA_VERSION) throw new Error('too new');
    migrated = migrateBackup({ schemaVersion: undo.schemaVersion, data: undo.data });
  } catch {
    throw new RestoreError("The saved copy couldn't be read, so nothing was changed.");
  }
  const checked = backupFileSchema.shape.data.safeParse(migrated.data);
  if (!checked.success || referenceProblem(checked.data as DataSnapshot)) {
    throw new RestoreError("The saved copy couldn't be read, so nothing was changed.");
  }
  await repo.transaction(async () => {
    await repo.replaceAll(checked.data as DataSnapshot);
    await repo.setMeta(RESTORE_UNDO_KEY, null);
  });
}

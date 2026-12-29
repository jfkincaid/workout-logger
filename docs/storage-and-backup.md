# Storage, backup and migrations

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 6. Storage, backup and migration rules

### 6.1 Repository interface (`src/storage/repository.ts`)

```ts
export interface DataSnapshot {
  exercises: Exercise[]; routines: Routine[]; workouts: Workout[];
  workoutExercises: WorkoutExercise[]; sets: WorkoutSet[];
  settings: SettingRecord[]; pluginData: PluginDataRecord[]; pluginMeta: PluginMetaRecord[];
}

export interface Repository {
  transaction<T>(fn: () => Promise<T>): Promise<T>;   // all-or-nothing across tables

  getExercise(id: Id): Promise<Exercise | undefined>;
  getExerciseByBuiltinKey(key: string): Promise<Exercise | undefined>;
  listExercises(opts?: { includeArchived?: boolean }): Promise<Exercise[]>;
  putExercise(e: Exercise): Promise<void>;

  getRoutine(id: Id): Promise<Routine | undefined>;
  listRoutines(opts?: { includeArchived?: boolean }): Promise<Routine[]>;
  putRoutine(r: Routine): Promise<void>;

  getActiveWorkout(): Promise<Workout | undefined>;
  getWorkout(id: Id): Promise<Workout | undefined>;
  listWorkouts(q?: { from?: LocalDate; to?: LocalDate; status?: WorkoutStatus; order?: 'newest' | 'oldest'; limit?: number; offset?: number }): Promise<Workout[]>;
  putWorkout(w: Workout): Promise<void>;
  deleteWorkout(id: Id): Promise<void>;                         // also deletes its workout exercises and sets

  listWorkoutExercises(workoutId: Id): Promise<WorkoutExercise[]>; // sorted by order
  putWorkoutExercise(we: WorkoutExercise): Promise<void>;
  deleteWorkoutExercise(id: Id): Promise<void>;                 // also deletes its sets

  listSets(q: { workoutId?: Id; workoutExerciseId?: Id; exerciseId?: Id; fromIso?: IsoDateTime; toIso?: IsoDateTime; order?: 'asc' | 'desc'; limit?: number }): Promise<WorkoutSet[]>;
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
  replaceAll(snapshot: DataSnapshot): Promise<void>;            // one transaction: clear every data table, then insert
  counts(): Promise<{ exercises: number; routines: number; workouts: number; sets: number }>;
}
```

The repository holds no business rules. Services (section 3.1) check limits, ordering, the single active workout and event emission. A later native wrap may replace the Dexie implementation with another (for example SQLite) that passes the same repository test suite (task 8).

### 6.2 Saving rules

- Logging a set is one `putSet` call, written before the UI shows it as logged. Never batch sets in memory.
- Every service call that changes more than one record uses `repository.transaction`.
- Events fire only after the write succeeds.
- On boot, if a workout is `in_progress`, the Log tab opens it. If it started more than 12 hours ago, the app asks "Finish this workout or keep going?" (Finish uses the last set's time as `finishedAt`; Discard is also offered with a confirmation.)

### 6.3 Backup file format (`src/core/backup/format.ts`)

```ts
export interface BackupFile {
  format: 'workout-logger-backup';
  schemaVersion: number;      // DATA_SCHEMA_VERSION when written
  appVersion: string;         // package.json version
  exportedAt: IsoDateTime;
  data: DataSnapshot;         // every table except meta
}
```

- File name: `workout-logger-backup-YYYY-MM-DD.json` (local date). Pretty-printed with 2-space indent.
- JSON export is the full backup. There is no partial JSON export in version 1.
- Restore steps, in this order:
  1. Read and `JSON.parse` the file. Bad JSON gives "This file isn't a Workout Logger backup."
  2. Check `format`. Wrong or missing gives the same message.
  3. If `schemaVersion` is higher than this app's, refuse: "This backup came from a newer version of the app. Update the app first." (Reload the app to update.)
  4. If lower, run backup migrations one step at a time (6.4).
  5. Validate with the zod schema for the current version. Also check references: every set's workout, workout exercise and exercise exist; every routine item's exercise exists. Any failure refuses the restore and changes nothing.
  6. Show the preview: counts in the file against counts now, and a warning if an unfinished workout will be lost. The confirm button reads "Replace all my data". This cannot be the default button.
  7. Save the current data as one JSON snapshot in `meta` under `restoreUndo` (replacing any earlier one).
  8. `replaceAll` in one transaction, then emit `data.restored`, then reload the app.
- "Undo last restore" appears in the backup screen while `restoreUndo` exists. It replaces everything with that snapshot (its own confirmation), then deletes `restoreUndo`.
- Round trip rule: export, restore into an empty database, export again. The two `data` objects must be deep-equal (tested in task 24 with made-up fixtures, including plugin data and a kg set).

### 6.4 Migration rules (whenever the data shape changes)

A task that changes any stored shape must, in the same pull request:

1. Bump `DATA_SCHEMA_VERSION` and add a new `db.version(n)` with an `.upgrade()` that converts existing records.
2. Add `migrateBackup_v{n-1}_to_v{n}(file)` in `src/core/backup/migrate.ts`. Migrations are pure functions and are never edited after release.
3. Add a frozen fixture `src/core/backup/__fixtures__/backup-v{n-1}.json` (made-up data) and a test that restores it into version n and checks the result.
4. Keep all older fixtures and their tests passing.
5. Say so in the pull request description. The milestone review records it in docs/HISTORY.md.

Plugin data follows the same idea through `dataVersion` and `migrateData`. Backups carry `pluginMeta`, so the host migrates restored plugin data on the next boot.

### 6.5 CSV export (`sets-csv`, from the backup plugin)

One row per set, finished workouts only, oldest first. UTF-8, no byte order mark, comma separated, RFC 4180 quoting, `\r\n` line ends, header row:

```
date,workout_start,time_zone,workout_name,exercise,equipment,primary_muscle,exercise_order,set_order,set_kind,weight,weight_unit,weight_means,sides,reps,rir,completed_at,logged_at,workout_id,exercise_id,set_id,workout_paused_seconds,workout_end,session_effort,session_effort_at,exercise_note,exercise_type,piece_seconds,distance,distance_unit,speed,incline,level,piece_effort,piece_started_at,cardio_style
```

`date` is `localDate`. Times are ISO UTC. `time_zone` is the workout's `timeZone` (IANA name, e.g. `America/New_York`). `completed_at` is the set's `completedAt`, which can be edited later; `logged_at` is its `createdAt`, the moment it was first logged, which edits never change. `rir` is empty when null. `weight_means` (`total` or `each`) and `sides` (`bilateral` or `unilateral`) come from the exercise, always written out, defaults included (task 36a); `weight` and `reps` stay as typed, so a total is `weight × 2` when `weight_means` is `each`, and reps are per side when `sides` is `unilateral` (section 4.2). `workout_name` is the workout name or empty. `workout_paused_seconds` (fix 18b, last so older spreadsheets keep their columns) is the workout's total paused time in whole seconds, `0` when never paused. `workout_end` (the workout's `finishedAt`, fix 3d) follows it, then `session_effort` (0 to 10, empty when not rated) and `session_effort_at` (when it was rated, empty when not rated) (fix 18e); session load is `session_effort` × the workout's minutes: (`workout_end` − `workout_start`) less `workout_paused_seconds`. `exercise_note` (fix 18f) is the workout exercise's `notes`, repeated on each of its set rows, empty when there is none. File name `workout-logger-sets-YYYY-MM-DD.csv`. Cardio (task 48): `exercise_type` is `strength` or `cardio`; each cardio piece gets its own row, in the place its exercise's sets would be, with `set_order` = the piece's `order`, `set_id` = its `id`, `completed_at`/`logged_at` = its `completedAt`/`createdAt`, and `set_kind`, `weight`, `weight_unit`, `weight_means`, `sides`, `reps` and `rir` empty; `piece_seconds`, `distance`, `distance_unit` (always written), `speed` (per hour, in `distance_unit`), `incline` (%), `level` and `piece_effort` (0 to 10) come from the piece, empty when null, and are empty on strength rows. A filter on `set_kind == "working"` keeps exactly the rows it kept before. `piece_started_at` (task 50) is the piece's `startedAt`, filled only when the app timed it; then it ran from `piece_started_at` to `completed_at`. `cardio_style` (fix 43b) is `rounds` on the rows of an exercise whose `cardioStyle` is `rounds` (the boxing built-ins: each row is one round, and round number = `set_order` + 1), and empty on every other row. CSV is for spreadsheets and R or Python, not for restore.

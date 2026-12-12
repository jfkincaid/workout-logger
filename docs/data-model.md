# Data model

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 4. Data model

### 4.1 Rules

- All ids are UUIDs from `crypto.randomUUID()`.
- Times are ISO 8601 UTC strings (`2026-11-30T14:05:00.000Z`).
- `localDate` is the calendar day (`YYYY-MM-DD`) in the phone's time zone when the workout started. Calendar and history group by it.
- Weight is stored as a number with its own unit. The UI enters and shows pounds. Never convert stored values; convert only for display or export when needed.
- Exercises are archived, never deleted, so history keeps names.
- At most one workout is `in_progress` at a time.
- Optional fields that are absent are `undefined` (not `null`) unless the type says `| null`. Indexed optional fields (like `builtinKey`) must be left out, not set to `null`, so the unique index ignores them.

### 4.2 Types (`src/core/model/types.ts`)

```ts
export type Id = string;          // UUID
export type IsoDateTime = string; // ISO 8601 UTC
export type LocalDate = string;   // YYYY-MM-DD in the device time zone

export type WeightUnit = 'lb' | 'kg';
export type SetKind = 'warmup' | 'working';
export type WeightMeans = 'total' | 'each';
export type Sides = 'bilateral' | 'unilateral';

export type Equipment =
  | 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith'
  | 'kettlebell' | 'bodyweight' | 'band' | 'other';

export type Muscle =
  | 'chest' | 'back' | 'lats' | 'traps' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'obliques' | 'lower_back' | 'glutes' | 'quads' | 'hamstrings' | 'adductors'
  | 'abductors' | 'calves' | 'full_body' | 'other';

export interface Exercise {
  id: Id;
  name: string;                 // e.g. "Bench Press (Barbell)"
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  weightMeans?: WeightMeans;    // absent = 'total'; 'each' = one dumbbell, cable stack or machine side (task 36a)
  sides?: Sides;                // absent = 'bilateral'; 'unilateral' = one side at a time, reps per side (task 36a)
  source: 'builtin' | 'custom';
  builtinKey?: string;          // stable key from exercises.json, e.g. "bench-press-barbell"; builtin only
  archived: boolean;
  notes?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface RoutineItem {
  id: Id;
  exerciseId: Id;
  order: number;                // 0-based position
  targetSets?: number;          // shown as a hint, e.g. "3 × 8"
  targetReps?: number;
  restSeconds?: number;         // overrides the default rest
  notes?: string;
}

export interface Routine {
  id: Id;
  name: string;                 // e.g. "Push Day"
  items: RoutineItem[];         // kept sorted by order
  archived: boolean;
  notes?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export type WorkoutStatus = 'in_progress' | 'finished';

export interface Workout {
  id: Id;
  status: WorkoutStatus;
  name?: string;                // routine name at start, or user-entered
  routineId: Id | null;         // routine it started from, if any
  startedAt: IsoDateTime;
  finishedAt: IsoDateTime | null;
  localDate: LocalDate;
  timeZone: string;             // IANA zone at start, e.g. "America/New_York"
  notes?: string;
  pauses: WorkoutPause[];       // oldest first; [] when never paused (schema version 3, fix 18b)
  sessionEffort?: number;       // 0 to 10 whole numbers, how hard the whole workout was; absent = not rated (schema version 4, fix 18e)
  sessionEffortAt?: IsoDateTime; // when sessionEffort was given; present exactly when it is
  updatedAt: IsoDateTime;
}

export interface WorkoutPause {
  startedAt: IsoDateTime;
  endedAt: IsoDateTime | null;  // null while paused; at most one open, only while in progress
  reason: 'paused' | 'reopened'; // 'reopened': the gap between Finish and Resume (fix 18d)
}

export interface WorkoutExercise {
  id: Id;
  workoutId: Id;
  exerciseId: Id;
  order: number;                // while in progress: the planned order; at finish, rewritten to the order done (task 37f)
  routineItemId: Id | null;     // set when it came from a routine item
  restSeconds?: number;         // overrides the default rest for this workout
  notes?: string;               // the exercise's note in this workout (fix 18f), trimmed; absent when none
}

export interface WorkoutSet {
  id: Id;
  workoutId: Id;
  workoutExerciseId: Id;
  exerciseId: Id;               // copy of the parent's exerciseId, for fast history queries
  order: number;                // 0-based within the workout exercise
  kind: SetKind;
  weight: number;               // >= 0; for bodyweight exercises this is added load
  weightUnit: WeightUnit;       // 'lb' for everything logged in version 1
  reps: number;                 // integer >= 0
  rir: number | null;           // integer 0-10; null = not recorded
  notes?: string;
  completedAt: IsoDateTime;     // when it was logged (editable for past workouts)
  createdAt: IsoDateTime;       // set once by logSet; edits never change it (CSV logged_at)
  updatedAt: IsoDateTime;
}

export interface SettingRecord { key: string; value: unknown; }      // keys "core.*" or "plugin.<id>.*"
export interface PluginDataRecord { pluginId: string; key: string; value: unknown; updatedAt: IsoDateTime; }
export interface PluginMetaRecord { pluginId: string; dataVersion: number; }
export interface MetaRecord { key: string; value: unknown; }         // e.g. "restoreUndo"
```

Each-side weights and one-side reps belong to the exercise, never to a set (task 36a). A set's `weight` and `reps` are stored exactly as typed. Records leave `weightMeans` and `sides` out when they are the defaults (`'total'`, `'bilateral'`), so data saved before task 36a already reads correctly. Built-ins take them from `exercises.json` (seeding keeps them in line; built-ins can't be edited); custom exercises set them in the library (task 37). Anything that needs totals (a later chart, volume) works them out: the load moved per rep is `weight × 2` when `weightMeans` is `'each'`, otherwise `weight`; total reps are `reps × 2` when `sides` is `'unilateral'`, otherwise `reps`; volume is the two multiplied.

Validation limits (enforced in services, not only the UI): weight 0 to 2000, reps 0 to 999, RIR integer 0 to 10 or null, names 1 to 80 characters after trimming. A custom exercise name can't match another exercise's name ignoring case and spacing (follow-up 37b), and each word's first letter, except small words like "and" and "of" that aren't first, is capitalized when it is created or renamed (follow-up 37h); names already stored, in the app or in a backup, are never rewritten.

### 4.3 Core settings (`core.*` keys, defaults)

| Key | Type | Default |
|---|---|---|
| `core.weightUnit` | `'lb' \| 'kg'` | `'lb'` (no UI to change it in version 1) |
| `core.weightStep` | number | `5` (stepper increment, pounds) |
| `core.defaultRestSeconds` | number | `120` |
| `core.disabledPlugins` | string[] | `[]` |
| `core.lastBackupAt` | IsoDateTime or null | `null` |
| `core.backupNudgeDays` | number | `7` |
| `core.weekStartsOn` | `0 \| 1` | `0` (Sunday) |
| `core.keepScreenOn` | boolean | `false` (written before fix 39a; now read only when `core.screenAwake` is unset: `true` means `'workout'`) |
| `core.screenAwake` | `'off' \| 'workout' \| '2min' \| '5min' \| '10min'` | `'off'` (how long the screen stays on during a workout; timed choices count from the last tap; fix 39a) |
| `core.doneExercises` | `{ workoutId: Id; workoutExerciseIds: Id[] }` or null | `null` (cards marked Done on the Log screen, in the order marked; ignored unless `workoutId` is the workout in progress; task 37c) |
| `core.askSessionEffort` | boolean | `true` (after Finish, ask how hard the whole workout was, 0 to 10; fix 18e) |

### 4.4 Built-in exercise library (`src/core/data/exercises.json`)

Our own list, written for this project, released under the repository's license. No outside list is copied, so there is no third-party license to track.

Each entry:

```json
{ "key": "bench-press-barbell", "name": "Bench Press (Barbell)", "equipment": "barbell",
  "primaryMuscle": "chest", "secondaryMuscles": ["triceps", "shoulders"] }
```

An entry may also carry `"weightMeans": "each"` and `"sides": "unilateral"`, only when they differ from the defaults. Task 36a sets them (its file lists every named choice and the rules for the rest).

Rules: `key` is lowercase kebab-case and never changes once released. Names use "Movement (Equipment)". About 100 entries. It must include at least these:

- Barbell: Back Squat, Front Squat, Deadlift, Romanian Deadlift, Bench Press, Incline Bench Press, Overhead Press, Bent-Over Row, Hip Thrust, Barbell Curl, Good Morning, Shrug.
- Dumbbell: Bench Press, Incline Bench Press, Shoulder Press, Lateral Raise, Rear Delt Fly, One-Arm Row, Curl, Hammer Curl, Overhead Triceps Extension, Goblet Squat, Bulgarian Split Squat, Lunge, Romanian Deadlift, Fly, Shrug.
- Machine: Leg Press, Hack Squat, Leg Extension, Seated Leg Curl, Lying Leg Curl, Chest Press, Pec Deck, Shoulder Press, Seated Row, Lat Pulldown (also cable), Hip Abduction, Hip Adduction, Standing Calf Raise, Seated Calf Raise, Assisted Pull-Up, Preacher Curl, Triceps Dip machine, Glute Kickback.
- Cable: Triceps Pushdown, Overhead Triceps Extension, Curl, Face Pull, Seated Row, Crossover/Fly, Lateral Raise, Woodchopper, Crunch, Pull-Through.
- Smith machine: Squat, Bench Press, Incline Press, Shoulder Press.
- Bodyweight: Pull-Up, Chin-Up, Push-Up, Dip, Inverted Row, Plank (reps = seconds is not supported; log as reps), Hanging Leg Raise, Back Extension, Crunch.
- Kettlebell: Swing, Goblet Squat.

### 4.5 Dexie schema (`src/storage/dexie/db.ts`)

Database name: `workout-logger`. All of the owner's GitHub Pages sites share one browser origin, so the name must be specific to this app. Do not use `localStorage` for app data; if anything ever needs it, prefix keys with `workout-logger:`.

```ts
db.version(1).stores({
  exercises:        'id, &builtinKey, name, archived',
  routines:         'id, name, archived',
  workouts:         'id, status, localDate, startedAt',
  workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
  sets:             'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
  settings:         'key',
  pluginData:       '[pluginId+key], pluginId',
  pluginMeta:       'pluginId',
  meta:             'key',
});
```

Version 2 (task 36a) repeats these stores unchanged; it marks the new optional exercise fields and needs no `.upgrade()`, since absent means the default.

`DATA_SCHEMA_VERSION` in `src/core/model/schema.ts` equals the highest Dexie version number. Changing either requires the migration rules in section 6.4.

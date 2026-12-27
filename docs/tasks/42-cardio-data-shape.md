# Task 42: Cardio data shape (schema version 5)

Milestone 10, cardio (Joel, 2026-12-27, "write up the plan"). The whole design and its research are in `docs/data-model.md` section 4.6; read that first.
Depends on: 3d, 18e, 18f, 19a, 35b (each must show `done` in STATUS.md).

Data shape, backup and restore only. No screen, service or CSV change; tasks 43 to 49 build on this. No new npm packages.

## The problem

Every exercise today is lifting: sets of weight, reps and RIR. Cardio (treadmill, elliptical, walks, intervals, boxing rounds) is logged as time, with distance, a machine setting and how hard it felt as extras.

## Build

### 1. Types (`src/core/model/types.ts`)

Add, next to the other small types:

```ts
/** Lifting (sets of weight and reps) or cardio (timed pieces). */
export type ExerciseType = 'strength' | 'cardio';
/** A machine setting a cardio piece can record. */
export type CardioSetting = 'speed' | 'incline' | 'level';
export type DistanceUnit = 'mi' | 'km';
```

`Exercise` gains, after `sides`:

```ts
  type?: ExerciseType; // absent = 'strength'
  cardioSettings?: CardioSetting[]; // cardio only: the settings its entry row offers, in this order; absent = none
```

A new interface, placed after `WorkoutExercise`:

```ts
/** One timed piece of a cardio exercise. A steady block is one piece; intervals are several. */
export interface CardioPiece {
  id: Id;
  order: number; // 0-based within the workout exercise
  seconds: number; // whole seconds, 1 to 86400
  distance: number | null; // >= 0, in distanceUnit; null = not recorded
  distanceUnit: DistanceUnit; // 'mi' for everything logged in this version
  speed: number | null; // in distanceUnit per hour (mph); null = not recorded
  incline: number | null; // percent grade, -10 to 40; null = not recorded
  level: number | null; // machine resistance or level, 0 to 100; null = not recorded
  effort: number | null; // whole number 0 to 10, same scale as sessionEffort; null = not rated
  completedAt: IsoDateTime; // when it was logged (editable for past workouts)
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}
```

`WorkoutExercise` gains, after `notes`:

```ts
  pieces?: CardioPiece[]; // cardio exercises only, sorted by order; absent = none logged
```

Leave `type`, `cardioSettings` and `pieces` out when they are the default (never `undefined`), so a round trip stays deep-equal. In a `CardioPiece`, every field is always present (`null`, not absent), like `WorkoutSet.rir`.

### 2. Validation helpers (`src/core/model/validation.ts`)

`isValidPieceSeconds` (whole number 1 to 86400), `isValidDistance` (finite, 0 to 1000), `isValidSpeed` (finite, 0 to 50), `isValidIncline` (finite, -10 to 40), `isValidLevel` (finite, 0 to 100), `isValidEffort` (whole number 0 to 10). Tests in `validation.test.ts`, including `NaN`, `Infinity`, negative and one-past-the-end values. Task 44's service uses them.

### 3. Schema version 5 (follow section 6.4 in full, as fix 18e did)

1. **Fixture first.** Before changing `types.ts`, write the current made-up fixture out as `src/core/backup/__fixtures__/backup-v4.json` (a full `BackupFile` at `schemaVersion: 4`, 2-space indent; a throwaway script using `makeFixture.ts` is fine, don't commit it). It is frozen from now on.
2. `DATA_SCHEMA_VERSION = 5` in `schema.ts`. In `db.ts`, `this.version(5).stores({...})` repeating version 4's stores exactly, no `.upgrade()`, with a one-line comment: absent fields already mean strength and no pieces. No new index: pieces live inside their workout exercise.
3. `migrateBackup_v4_to_v5` in `migrate.ts`: returns the file with `schemaVersion: 5` and nothing else changed; add it to `backupMigrations`.
4. `format.ts`: `exerciseSchema` gains `type: z.enum(['strength', 'cardio']).optional()` and `cardioSettings: z.array(z.enum(['speed', 'incline', 'level'])).optional()`; a `pieceSchema` checks every field with the ranges above (`order` a whole number ≥ 0, times as strings like the other times); `workoutExerciseSchema` gains `pieces: z.array(pieceSchema).optional()`.
5. `restore.ts`, `referenceProblem`: also return a problem (`'cardio'`) when a workout exercise has pieces but its exercise isn't `type: 'cardio'`, when a set's exercise is `type: 'cardio'`, or when an exercise that isn't cardio has `cardioSettings`. Section 6.3's steps stay in order; this is part of step 4.
6. `makeFixture.ts`: add one made-up cardio exercise (`type: 'cardio'`, `cardioSettings: ['speed', 'incline']`) and one finished workout exercise using it with two pieces (one with every field filled, one with only `seconds`), so the round-trip tests carry cardio.
7. `backup-v1.json` to `backup-v4.json` and their tests keep passing, and each restores at version 5 with no cardio fields added. Say in the pull request that the schema changed.

### 4. Plugin API

`src/plugin-api/index.ts` re-exports `CardioPiece`, `ExerciseType`, `CardioSetting` and `DistanceUnit` next to the other model types. Add a dated line to `src/plugin-api/CHANGELOG.md`: `Exercise` gains optional `type` and `cardioSettings`, `WorkoutExercise` gains optional `pieces`, and the four types are exported (not breaking; `PLUGIN_API_VERSION` stays 1).

## Read first, and only these

- `docs/data-model.md`: sections 4.2 and 4.6
- `docs/storage-and-backup.md`: sections 6.3 and 6.4
- `docs/plugin-api.md`: section 5.4 (only the changelog rule)
- `src/core/model/types.ts`, `src/core/model/schema.ts`, `src/core/model/validation.ts`, `src/core/model/validation.test.ts`
- `src/storage/dexie/db.ts`
- `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/restore.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/makeFixture.ts`
- `src/integration/backupDexie.test.ts`
- `src/plugin-api/index.ts` (the re-export lines at the top), `src/plugin-api/CHANGELOG.md`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

`src/core/model/types.ts`, `schema.ts`, `validation.ts`, `validation.test.ts`; `src/storage/dexie/db.ts`; `src/core/backup/format.ts`, `migrate.ts`, `restore.ts`, `backup.test.ts`, `__fixtures__/makeFixture.ts`, `__fixtures__/backup-v4.json` (new); `src/integration/backupDexie.test.ts`; `src/plugin-api/index.ts`, `CHANGELOG.md`; your STATUS.md row. No new npm packages.

## Done when

- `backup.test.ts`: a version 4 file (the frozen fixture) migrates to 5 unchanged but for `schemaVersion` and restores; the fixture with cardio round-trips deep-equal; each of these is refused and changes nothing: pieces on a strength exercise, a set on a cardio exercise, `cardioSettings` on a strength exercise, a piece with `seconds: 0`, `seconds: 1.5`, `effort: 11`, `incline: -11`, `distance: -1`, a missing `distanceUnit`; a version 6 file is refused.
- `backupDexie.test.ts`: the cardio fixture backs up, restores over a seeded Dexie database and backs up again deep-equal; a database created at version 4 opens at version 5 with its rows unchanged.
- `validation.test.ts` covers each new helper.
- No other behavior changes: no screen, service or CSV file is touched. No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Open the app: your workouts, routines and history are all still there.
2. More, then Backup & export: make a backup, then restore it. The preview counts match, and everything is still there afterward.

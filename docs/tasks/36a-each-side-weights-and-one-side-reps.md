# Task 36a: Each-side weights and one-side reps

Milestone 8: Exercise library and custom exercises
Depends on: 12, 13, 17, 24, 26, 34, 35 (each must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-03), not a fix to task 36. It is numbered 36a so it is built before task 37 without renumbering the later tasks. Task 37 depends on it.

## The problem

Today the weight box holds whatever Joel types. Nothing records whether `50` on a dumbbell bench press means one dumbbell or both, or whether `8` reps on a one-arm row means each side. Logging works, but later totals and charts that mix barbell and dumbbell work would be wrong.

## The design

Two optional settings on the **exercise**, never on a set:

- `weightMeans`: `'total'` (default) or `'each'`. `'each'` means the number is one dumbbell, one cable stack, or one side of a plate-loaded machine, and the side or hand opposite carries the same.
- `sides`: `'bilateral'` (default, both sides together) or `'unilateral'` (one side at a time). Reps then count per side.

Absent means the default, so every exercise, workout and backup saved before this task already reads as total and both sides. Stored set values never change.

Built-ins come preset (table below). Custom exercises are set once, in the library (task 37). Built-ins can't be edited, as today.

At the gym nothing new to tap: the only change is the label words above the entry fields. Joel wants the gym side "clean, crisp, and minimal".

## Read first, and only these

- `docs/data-model.md`: section 4.2 (`Exercise`, and the paragraph after the types), 4.4, 4.5
- `docs/storage-and-backup.md`: section 6.3, 6.4, 6.5
- `docs/logging-screen.md`: section 10
- `src/core/model/types.ts`, `src/core/model/schema.ts`
- `src/core/data/seed.ts`, `src/core/data/seed.test.ts`, `src/core/data/exercises.test.ts`
- `src/storage/dexie/db.ts`
- `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/restore.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/makeFixture.ts`
- `src/core/services/exerciseService.ts`, `src/core/services/services.test.ts` (only the exercise service tests)
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`
- `src/app/components/SetEntryRow.tsx`, `src/app/components/SetEditSheet.tsx`, `src/app/components/ExerciseCard.tsx`, `src/app/components/SetEntry.test.tsx`
- `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`
- `src/plugins/history/format.ts`, `src/plugins/history/ExercisesView.tsx`, `src/plugins/history/history.test.tsx`
- `src/plugin-api/CHANGELOG.md`
- `src/ui/index.ts`

Do not read `src/core/data/exercises.json` (CLAUDE.md). Change it with a small one-off Node script (step 3) and check it with its tests.

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Types

In `types.ts`, add to `Exercise`, right after `secondaryMuscles`:

```ts
  weightMeans?: 'total' | 'each';         // absent = 'total'; 'each' = one dumbbell, stack or side
  sides?: 'bilateral' | 'unilateral';     // absent = 'bilateral'; 'unilateral' = one side at a time, reps per side
```

Export `type WeightMeans = 'total' | 'each'` and `type Sides = 'bilateral' | 'unilateral'` and use them. Records keep the field out when it is the default: never store `'total'` or `'bilateral'`, so a round trip stays deep-equal. Leave the key out entirely (don't set it to `undefined`).

### 2. Schema version 2 (section 6.4)

This is the app's first schema bump. Follow all five steps of section 6.4:

1. **Fixture first.** Before changing `types.ts`, write the current made-up fixture out as `src/core/backup/__fixtures__/backup-v1.json` (a full `BackupFile` at `schemaVersion: 1`, 2-space indent; a throwaway script using `makeFixture.ts` is fine, don't commit the script). It is frozen from now on.
2. `DATA_SCHEMA_VERSION = 2` in `schema.ts`. In `db.ts`, add `this.version(2).stores({...})` repeating version 1's stores exactly (no index changes). No `.upgrade()` is needed, because absent fields already mean the defaults; say so in a one-line comment.
3. In `migrate.ts`, add `migrateBackup_v1_to_v2`: returns the file with `schemaVersion: 2` and nothing else changed. Register it as `backupMigrations[1]`.
4. In `format.ts`, add `weightMeans: z.enum(['total', 'each']).optional()` and `sides: z.enum(['bilateral', 'unilateral']).optional()` to `exerciseSchema`.
5. `applyUndo` in `restore.ts`: an undo copy saved at version 1 must still work after the update. Run the record through `migrateBackup({ schemaVersion: undo.schemaVersion, data: undo.data })` before the zod check, and refuse (as today) if the version is higher than the app's.

### 3. Built-in presets (`exercises.json` and `seed.ts`)

Add the two fields to `BuiltinExercise` (optional, same types). Write a one-off Node script (not committed) that loads `exercises.json`, sets the fields by exact `name` from the table and rules below, writes the file back with the same formatting, and prints every entry it changed. Paste that printed list into the pull request so the reviewer and Joel can check it without opening the file.

Named entries (names as the staples test checks them):

| Name | weightMeans | sides | Why |
|---|---|---|---|
| Bench Press (Dumbbell) | each | | two dumbbells |
| Incline Bench Press (Dumbbell) | each | | two dumbbells |
| Shoulder Press (Dumbbell) | each | | two dumbbells |
| Lateral Raise (Dumbbell) | each | | two dumbbells |
| Rear Delt Fly (Dumbbell) | each | | two dumbbells |
| Curl (Dumbbell) | each | | two dumbbells |
| Hammer Curl (Dumbbell) | each | | two dumbbells |
| Romanian Deadlift (Dumbbell) | each | | two dumbbells |
| Fly (Dumbbell) | each | | two dumbbells |
| Shrug (Dumbbell) | each | | two dumbbells |
| One-Arm Row (Dumbbell) | | unilateral | one dumbbell, so the weight is already the working side's: shows `50 × 8 each side` |
| Bulgarian Split Squat (Dumbbell) | each | unilateral | a dumbbell in each hand, one leg at a time |
| Lunge (Dumbbell) | each | unilateral | a dumbbell in each hand, reps per leg |
| Overhead Triceps Extension (Dumbbell) | | | one dumbbell held in both hands |
| Goblet Squat (Dumbbell) | | | one dumbbell |
| Crossover (Cable) | each | | one stack each side |
| Lateral Raise (Cable) | | unilateral | one handle, one arm at a time |
| Woodchopper (Cable) | | unilateral | reps per side |
| Glute Kickback (Machine) | | unilateral | one leg at a time |

Every other entry, by rule (the named table wins over a rule):

- `sides: 'unilateral'` when the name contains (any case) `One-Arm`, `Single-Arm`, `One-Leg`, `Single-Leg`, `Split Squat`, `Lunge`, `Step-Up`, `Pistol`, `Concentration`, `Suitcase` or `Woodchopper`.
- `weightMeans: 'each'` when the equipment is `dumbbell`, except: names with `Goblet`, `Pullover` or `Overhead Triceps Extension` (one dumbbell), and unilateral arm moves (`One-Arm`, `Single-Arm`, `Concentration`, `Suitcase`), which hold one dumbbell.
- `weightMeans: 'each'` for `cable` entries whose name contains `Crossover` or `Fly` (two stacks), and `kettlebell` entries whose name contains `Double`.
- Everything else (barbell, smith, machine, bodyweight, other cable and kettlebell work) stays at the defaults. Machines are assumed to be weight-stack machines; a plate-loaded iso-lateral machine (for example a Hammer Strength press) is a custom exercise set to "each" in the library.

In `seed.ts`:

- New built-ins get the entry's fields (only when present).
- Existing built-ins (matched by `builtinKey`) get their `weightMeans` and `sides` brought in line with the entry on every run: set the field when the entry has it, remove the key when it doesn't. Write the record (with a new `updatedAt`) only when something changed. Never touch `archived` or any other field. This is how Joel's phone, and any restored older backup, pick up the presets. Built-ins can't be edited (`BuiltinExerciseLocked`), so the list owns these two fields.
- Update the doc comment: it no longer says "never changes an existing one".

### 4. Exercise service

`NewExercise` gains optional `weightMeans` and `sides`. `createCustom` and `editCustom` accept them, reject any other string with `ValidationError`, and store only non-default values (passing `'total'` or `'bilateral'` removes the key). Built-ins still throw `BuiltinExerciseLocked` on edit. Emit `exercise.changed` as today.

### 5. Labels in the app (the only change at the gym)

Add `src/ui/loading.ts` and export it from `src/ui/index.ts`. `src/ui` imports nothing from `src/`, so type the input structurally: `interface LoadingLike { weightMeans?: 'total' | 'each'; sides?: 'bilateral' | 'unilateral' }`.

- `weightLabel(ex: LoadingLike): string`: `Weight (lb)` or `Weight (lb each)`.
- `repsLabel(ex: LoadingLike): string`: `Reps` or `Reps (each side)`.
- `setText(weight: number, reps: number, ex: LoadingLike): string`: `185 × 8`, `50 each × 8`, `50 × 8 each side`, `25 each × 8 each side`.

Where they're used:

- **Logging screen** (`SetEntryRow.tsx`, and the set edit sheet in `SetEditSheet.tsx`): the visible label above the weight field uses `weightLabel`, the one above reps uses `repsLabel`. Pass the card's exercise (or its two fields) in from `ExerciseCard.tsx`. Keep the `NumberField` `label` props (`Weight`, `Reps`) unchanged; tests and screen readers use them. Nothing else on the card changes: the logged set rows (`2  185 × 8  RIR 2`) and the "Last time" line stay as they are, because the labels sit right under them in the same card. No new button, toggle, chip or tap.
- **Workout detail** (`WorkoutDetailScreen.tsx`, past workouts): each set row's `{weight} × {reps}` uses `setText`.
- **History plugin**: `setLabel` in `format.ts` takes the exercise as a second argument and uses `setText` inside, keeping the `W` prefix and ` RIR n`; update its callers (`ExercisesView.tsx` has the exercise in hand).

### 6. CSV export (section 6.5)

Add two columns after `weight_unit`: `weight_means` (`total` or `each`) and `sides` (`bilateral` or `unilateral`), always filled, with defaults written out. The full header is in section 6.5. `weight` stays exactly as typed.

### 7. Plugin API

`src/plugin-api/index.ts` doesn't change (it re-exports `Exercise`). Add a dated line to `src/plugin-api/CHANGELOG.md`: `Exercise` gains optional `weightMeans` and `sides`; additive, `PLUGIN_API_VERSION` stays 1 (section 5.4).

## Files to touch

`src/core/model/types.ts`, `src/core/model/schema.ts`, `src/storage/dexie/db.ts`, `src/core/data/exercises.json` (by script only), `src/core/data/seed.ts`, `src/core/data/seed.test.ts`, `src/core/data/exercises.test.ts`, `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/restore.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/backup-v1.json` (new), `src/core/backup/__fixtures__/makeFixture.ts`, `src/core/services/exerciseService.ts`, `src/core/services/services.test.ts`, `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `src/ui/loading.ts` and its test (new), `src/ui/index.ts`, `src/app/components/SetEntryRow.tsx`, `src/app/components/SetEditSheet.tsx`, `src/app/components/ExerciseCard.tsx`, `src/app/components/SetEntry.test.tsx`, `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`, `src/plugins/history/format.ts`, `src/plugins/history/ExercisesView.tsx`, `src/plugins/history/history.test.tsx`, `src/plugin-api/CHANGELOG.md`, `src/integration/backupDexie.test.ts` (only a count, if needed), your STATUS.md row. No new npm packages. Any existing test that checks `schemaVersion: 1` from a fresh export, or the CSV header, may change its expected value; name each in the pull request.

## Done when

- `exercises.test.ts`: every named entry in the table above has exactly the listed values (blank = key absent); every built-in whose name contains `One-Arm`, `Split Squat` or `Lunge` is unilateral; no barbell, smith or bodyweight entry is `each`; only the two allowed values ever appear.
- `seed.test.ts`: a fresh seed stores the presets; seeding over built-ins saved without the fields adds them; seeding over a built-in whose field the list no longer has removes it; an archived built-in stays archived; a second seed writes nothing.
- Exercise service tests: create and edit with `each` and `unilateral`; passing the defaults removes the keys; a bad value throws `ValidationError`; editing a built-in still throws `BuiltinExerciseLocked`.
- Backup tests: `backup-v1.json` restores into version 2 with every record unchanged except `schemaVersion`; `makeFixture.ts` gains one made-up custom exercise with `weightMeans: 'each'` and `sides: 'unilateral'` (and a set on it), and the round trip stays deep-equal; a backup with `schemaVersion: 3` is refused; Undo works with an undo copy saved at version 1. The Dexie round trip in `src/integration/backupDexie.test.ts` still passes (change a count there only if the new fixture exercise changes it, and say so).
- `loading.ts` tests cover all four `setText` forms and both labels.
- Logging screen tests: Bench Press (Dumbbell)-style exercise shows `Weight (lb each)`; a unilateral one shows `Reps (each side)`; a barbell one shows `Weight (lb)` and `Reps`; the set edit sheet matches; the count of buttons and chips on a card is the same as before.
- Workout detail and history show `50 each × 8` and `50 × 8 each side` for those exercises.
- CSV test: the new header, and a row with `each` and `unilateral`.
- `npm run check` and `npm run build` pass.

## iPhone check (after it goes live)

1. Open the app from the home screen icon. Your earlier workouts and settings are all still there.
2. Start a workout and add Bench Press (Dumbbell): the label above the weight reads `Weight (lb each)`. Add One-Arm Row (Dumbbell): the reps label reads `Reps (each side)`. Add Bench Press (Barbell): `Weight (lb)` and `Reps` as before. There are no new buttons.
3. Log a set on each and finish. In History, the dumbbell bench set reads `… each × …` and the row set reads `… × … each side`.
4. Export a JSON backup, then open Restore with it: the preview counts match. Export the sets CSV: it has `weight_means` and `sides` columns.

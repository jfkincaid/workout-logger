# Fix 18h: Workouts that wait to start (schema version 7)

Follow-up after milestone 10 (Joel, 2026-12-28, "Write the spec"). He compared mockups on a page ("Start workout button", Claude artifact, Dec 28; not in the repository) and chose: a Start workout button where Finish workout sits, and the first logged set starts the clock if he never taps it.
Depends on: 18b, 18d, 50 (each must show `done` in STATUS.md).

Data shape, service and events only. No screen change (fix 18i adds the button and the labels). No CSV column change. No new npm packages.

## The problem

`startWorkout` sets `startedAt`, `localDate` and `timeZone` the moment a workout is created, so the clock runs while Joel adds exercises at home or in the locker room. That time counts as workout time, moves `workout_start` in the CSV (he lines sets up with heart rate from his watch), and can put a workout planned late at night on the wrong calendar day.

## The design

A new workout starts **not started**: it exists, it is the active workout (so the Log screen shows it and a second one can't be made), exercises can be added, moved, swapped and removed, but its clock hasn't started. It starts when either of these happens first:

- **Start workout** is tapped (fix 18i calls `beginWorkout`), or
- something is **logged**: a set (`logSet`), a cardio piece (`logPiece`, `repeatPieces`), or a cardio timer is started (`startCardioTimer`). The workout starts at that same moment, in the same transaction, so no set or piece is ever earlier than the workout's start.

When it starts, `startedAt`, `localDate` and `timeZone` are set again from that moment, as if the workout had been created then.

## Build

### 1. Data shape (schema version 7)

In `types.ts`, `Workout` gains, after `pauses`:

```ts
  notStarted?: true; // the clock hasn't started yet (fix 18h); absent = started. startedAt then holds the creation time.
```

Left out when absent (never `false` or `undefined`). Rules: only on an `in_progress` workout; such a workout has `pauses: []`, no set, no piece and no `timerStartedAt` on any of its workout exercises.

Follow section 6.4 in full, as tasks 42, 50 and fix 18e did:

1. **Fixture first:** write the current made-up fixture out as `src/core/backup/__fixtures__/backup-v6.json` (full `BackupFile` at `schemaVersion: 6`, 2-space indent, throwaway script not committed). Frozen from now on.
2. `DATA_SCHEMA_VERSION = 7`. `db.ts`: `this.version(7).stores({...})` repeating version 6's stores, no `.upgrade()`, a one-line comment (absent means started, so every existing workout is unchanged).
3. `migrateBackup_v6_to_v7`: raises `schemaVersion` only.
4. `format.ts`: `notStarted: z.literal(true).optional()` on the workout.
5. `restore.ts`, `referenceProblem`: refuse (`'workout'`, or the nearest existing problem name) `notStarted` on a finished workout, on one with any pause, or on one that has a set, a piece or a running cardio timer.
6. `backup.test.ts`: an in-progress not-started workout with two workout exercises and no sets round-trips deep-equal; each of the refusals in step 5 is refused and changes nothing; `backup-v1.json` to `backup-v6.json` still restore. Say in the pull request that the schema changed.

### 2. Workout service (`workoutService.ts`)

Use the service's clock for "now" throughout.

- `startWorkout` (empty and from a routine) saves the workout with `notStarted: true`. Everything else stays as today, including the `workout.started` event (it means "a workout now exists").
- New `beginWorkout(workoutId): Promise<Workout>`: the workout must be in progress and not started (`WorkoutNotInProgress` or `ValidationError` with a plain message otherwise). Sets `startedAt` = now, `localDate` and `timeZone` from now as `startWorkout` does, `updatedAt` = now, removes `notStarted`. One transaction; emits the new event `workout.begun`.
- One private helper does that work inside an existing transaction (`beginIfNeeded(workout, at, emit)`), so `logSet`, `logPiece`, `repeatPieces` and `startCardioTimer` call it first, at the same `at` they save, when the workout has `notStarted`. Their own events come after `workout.begun`.
- Refused while not started, with a plain `ValidationError`: `pauseWorkout` ("Start the workout before pausing it"), `finishWorkout` ("Start the workout before finishing it", whatever `finishedAt` is given) and `editWorkout`. The screen hides those buttons (fix 18i); the service still guards them.
- `discardWorkout`, `renameWorkout`, `addExercise`, `removeExercise`, `swapExercise`, `moveExercise`, `setRestSeconds` and `setExerciseNote` work as today and don't start the clock.
- `reopenWorkout` needs nothing new: a finished workout never has `notStarted`.

Events in `src/core/events/types.ts`:

```ts
  'workout.begun': { workoutId: Id; at: IsoDateTime }; // the clock started (fix 18h)
```

Plugin API: CHANGELOG line for the new field, method and event (not breaking; `PLUGIN_API_VERSION` stays 1).

### 3. Time helpers (`src/core/model/pauses.ts`)

`activeMs` returns 0 for a workout with `notStarted` (widen its `Pick` to include `notStarted`). Nothing else there changes. History, the Data screen and the CSV only read finished workouts, so they need nothing.

## Read first, and only these

- `docs/data-model.md`: section 4 (the `Workout` interface)
- `docs/storage-and-backup.md`: sections 6.3, 6.4
- `src/core/model/types.ts`, `src/core/model/schema.ts`, `src/core/model/pauses.ts` and its test
- `src/storage/dexie/db.ts`
- `src/core/backup/format.ts`, `migrate.ts`, `restore.ts`, `backup.test.ts`, `__fixtures__/makeFixture.ts`
- `src/core/events/types.ts`
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`
- `src/integration/workoutServiceDexie.test.ts`
- `src/plugin-api/CHANGELOG.md`

Open other files only if a check fails, and name them in the pull request. Many existing service and screen tests start a workout and then pause, finish or check its clock. Where a test now fails for that reason only, add a `beginWorkout` call (or log a set first) in that test; don't change what the test checks. List those tests in the pull request.

## Files to touch

The files above (not the docs), plus `src/core/backup/__fixtures__/backup-v6.json` (new), any test that only needs a `beginWorkout` step, and your STATUS.md row. No new npm packages.

## Done when

- `services.test.ts` (fake clock):
  - `startWorkout` saves `notStarted: true`, from a routine too.
  - Advance 10 minutes, `beginWorkout`: `startedAt` and `localDate` are the new moment, `notStarted` is gone, `workout.begun` was emitted once; a second `beginWorkout` is refused.
  - A workout created at 11:50 PM and begun at 12:10 AM gets the next day's `localDate`.
  - Advance 5 minutes, then `logSet` with no Start: the workout starts at that moment; the set's `createdAt` equals the new `startedAt`; events come in the order `workout.begun`, `set.logged`. The same for `logPiece`, `repeatPieces` and `startCardioTimer`.
  - A second set doesn't move `startedAt`.
  - `pauseWorkout`, `finishWorkout` (with and without `finishedAt`) and `editWorkout` are refused while not started; `discardWorkout` works; adding, moving, swapping and removing exercises don't start the clock.
- `pauses.test.ts`: `activeMs` is 0 while not started, and counts from the new `startedAt` after begin.
- `backup.test.ts`: as in step 6 above; the v6 fixture migrates and restores.
- `workoutServiceDexie.test.ts`: start, add an exercise, log a set, on Dexie: the workout read back through `getWorkout` has no `notStarted` and `startedAt` equal to the set's `createdAt`.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check

None yet: the button comes in fix 18i. Check the app still opens with your data, and a backup and restore still work. Note: until 18i is built, a new workout shows `0:00` until you log the first set.

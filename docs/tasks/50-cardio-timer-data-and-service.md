# Task 50: Cardio timer, data and service (schema version 6)

Milestone 10, cardio (Joel, 2026-12-27: "Write the plan", for a Start and Stop timer so the times are right). Design: `docs/data-model.md` section 4.6, "Timer".
Depends on: 44, 46, 48.

Data shape, service, events and one CSV column. No screen change (task 51 adds the buttons). No new npm packages.

## The problem

A typed-in piece's `completedAt` is when Log was tapped, and its start is only a guess. Joel lines up pieces with heart rate from his watch, so he wants the app to time a piece: Start, then Stop (or Next for the following interval). The app saves only the start moment, so a locked phone or a closed app loses nothing.

## Build

### 1. Data shape (schema version 6)

In `types.ts`, `WorkoutExercise` gains, after `pieces`:

```ts
  timerStartedAt?: IsoDateTime; // cardio only: a timer is running for the next piece; absent = none
```

`CardioPiece` gains, after `effort`:

```ts
  startedAt?: IsoDateTime; // set only when the app timed this piece; absent = typed in
```

Both are left out when absent (never `undefined`). Follow section 6.4 in full, as tasks 42 and 18e did:

1. **Fixture first:** write the current made-up fixture out as `src/core/backup/__fixtures__/backup-v5.json` (full `BackupFile` at `schemaVersion: 5`, 2-space indent, throwaway script not committed). Frozen from now on.
2. `DATA_SCHEMA_VERSION = 6`. `db.ts`: `this.version(6).stores({...})` repeating version 5's stores, no `.upgrade()`, a one-line comment (absent means no timer and typed in).
3. `migrateBackup_v5_to_v6`: raises `schemaVersion` only.
4. `format.ts`: both optional strings, checked like the other times.
5. `restore.ts`, `referenceProblem`: refuse (`'cardio'`) `timerStartedAt` on a workout exercise that isn't cardio, on one in a finished workout, or on two workout exercises of one workout.
6. `makeFixture.ts`: give one cardio piece a `startedAt` (its `completedAt` minus its `seconds`). The fixture's workouts are finished, so it has no `timerStartedAt`; test that case with a made-up in-progress workout in `backup.test.ts`.
7. `backup-v1.json` to `backup-v5.json` still restore. Say in the pull request that the schema changed.

### 2. Workout service (`workoutService.ts`)

Use the service's clock for "now" throughout.

- `startCardioTimer(workoutExerciseId)`: the exercise must be cardio, the workout in progress and not paused, and no workout exercise of that workout may have a timer running (each is a `ValidationError` with a plain message). Sets `timerStartedAt` = now and emits `cardioTimer.started`.
- `stopCardioTimer(workoutExerciseId, extras, opts?: { next?: boolean }): Promise<CardioPiece>`, where `extras` is `PieceInput` without `seconds`: logs a piece with `seconds` = whole seconds from `timerStartedAt` to now (at least 1), `startedAt` = `timerStartedAt`, `completedAt` and `createdAt` = now, the extras checked as in `logPiece`. Without `next`, removes `timerStartedAt`; with `next`, sets it to the same now, so the next piece starts with no gap. One transaction; emits `piece.logged`, then `cardioTimer.stopped` (with `next`).
- `cancelCardioTimer(workoutExerciseId)`: removes `timerStartedAt`, logs nothing, emits `cardioTimer.stopped` with `next: false`.
- `pauseWorkout` stops a running timer first (as `stopCardioTimer` with empty extras, at the pause moment) in the same transaction.
- `finishWorkout`: an ordinary finish stops a running timer the same way at the finish moment. A finish given an earlier `finishedAt` (the 12-hour "Finish" in `LogScreen.tsx`) cancels it instead, so a forgotten timer never becomes a 12-hour piece.
- `swapExercise` is refused while a timer runs, as when a piece exists. `removeExercise` and `discardWorkout` need nothing extra.
- `editPiece`: if `seconds` or `completedAt` changes on a piece with `startedAt`, remove `startedAt` (the piece is no longer timed exactly). Other edits keep it.

Events in `src/core/events/types.ts`:

```ts
  'cardioTimer.started': { workoutId: Id; workoutExerciseId: Id; at: IsoDateTime };
  'cardioTimer.stopped': { workoutId: Id; workoutExerciseId: Id; at: IsoDateTime; next: boolean };
```

Plugin API: CHANGELOG line for the new fields and events (not breaking; `PLUGIN_API_VERSION` stays 1).

### 3. CSV (`src/plugins/backup/csv.ts`)

Add `piece_started_at` as the new **last** column, after `piece_effort`: a cardio row's `startedAt` (ISO UTC), empty when typed in and on strength rows. In the README's CSV section, add the column and one line: `` `piece_started_at` is filled only when the app timed the piece with Start; then the piece ran from `piece_started_at` to `completed_at`. ``

## Read first, and only these

- `docs/data-model.md`: section 4.6
- `docs/storage-and-backup.md`: sections 6.3, 6.4, 6.5
- `src/core/model/types.ts`, `src/core/model/schema.ts`
- `src/storage/dexie/db.ts`
- `src/core/backup/format.ts`, `migrate.ts`, `restore.ts`, `backup.test.ts`, `__fixtures__/makeFixture.ts`
- `src/core/events/types.ts`
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`
- `src/integration/workoutServiceDexie.test.ts`
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, and the CSV section of `README.md`
- `src/plugin-api/CHANGELOG.md`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

The files above (not the docs), plus `src/core/backup/__fixtures__/backup-v5.json` (new); your STATUS.md row. No new npm packages.

## Done when

- `services.test.ts` (fake clock): start, advance 95.4 s, stop with speed 3: a piece of 95 s with `startedAt` and `completedAt` 95.4 s apart and speed 3, timer gone; stop with `next`: the next timer starts at the same moment and no time is lost; a second timer in the same workout, a timer on a strength exercise, and a start while paused are refused; pause and an ordinary finish each stop a running timer and log the piece; a 12-hour finish with an earlier `finishedAt` cancels it and logs nothing; cancel logs nothing; swap is refused while a timer runs; editing a timed piece's seconds removes `startedAt`, editing its effort doesn't.
- `backup.test.ts`: the v5 fixture migrates and restores; the fixture with a timed piece round-trips deep-equal; an in-progress workout with a running timer round-trips; each of the three `timerStartedAt` problems is refused.
- `workoutServiceDexie.test.ts`: start, stop with `next`, stop, on Dexie: two pieces back to back, read back through `getWorkout`.
- `csv.test.ts`: the header ends with `,piece_effort,piece_started_at`; a timed piece writes its `startedAt`; a typed piece and a strength row leave it empty.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check

None yet: the buttons come in task 51. Check the app still opens with your data, and a backup and restore still work.

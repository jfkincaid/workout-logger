# Fix 18b: Pause a workout

Follow-up after version 0.9.0 (Joel, 2026-12-09).
Depends on: 18a, 33, 36a, 37c, 37f, 37g (each must show `done` in STATUS.md).

A planned addition, not a fix. It is the first of three changes to the workout screen, built in order: 18b (pause), 18c (Finish button at the bottom), 18d (resume a finished workout).

## The problem

Joel sometimes has to stop in the middle of a workout: a phone call, or a machine that is taken for longer than a normal rest. Today the clock keeps running, the rest timer beeps while he is away, and the break counts as workout time. That makes the workout look longer and easier than it was, and it skews the session load measure he chose for a future calendar (average effort × minutes, after Foster's session-RPE method, which counts training minutes only).

## The design

- **Pause workout** goes in the header ⋯ menu, above Discard workout. It is hidden while the workout is paused.
- While paused, a full-width bar shows in the workout header, as its own row like the rest bar: `Paused 4:12` (counting up) and a **Resume** button. The elapsed clock in the header stops at the time it had when he paused.
- Pausing stops the rest timer: the rest bar goes away, as it does at Finish, and no chime sounds.
- **Logging a set ends the pause by itself**, at the moment the set is logged. Everything else on the screen works as usual while paused: cards, Done, the ⋯ menus, the set edit sheet.
- **Pauses are saved** on the workout: when each started and ended. Workout time everywhere is the time from start to finish minus the paused time: the header clock, the workout detail screen, the History session cards and week cards, and the History query's `durationSeconds`. The backup keeps the pauses, and the CSV gets one new last column with the paused seconds.
- A pause survives a reload: close the app while paused and it opens still paused.
- Finish while paused ends the pause at the finish time. The 12-hour dialog's Finish (finished at the last set's time) drops any pause that starts after that time and cuts one that runs past it.
- Pausing does not change the 12-hour rule; it still counts from the start.

## Read first, and only these

- `docs/logging-screen.md`: section 10
- `docs/data-model.md`: section 4.2 (the `Workout` type) and 4.5
- `docs/storage-and-backup.md`: sections 6.4 and 6.5
- `docs/plugin-api.md`: section 5.4 (only the changelog rule)
- `src/core/model/types.ts`, `src/core/model/schema.ts`
- `src/core/events/types.ts`
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`
- `src/core/services/historyService.ts` (the `durationSeconds` lines only)
- `src/storage/dexie/db.ts`, `src/integration/workoutServiceDexie.test.ts`
- `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/makeFixture.ts`
- `src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`
- `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx` (for the test setup)
- `src/app/screens/WorkoutDetailScreen.tsx` (the duration lines only)
- `src/plugins/rest-timer/restTimer.ts`, `src/plugins/rest-timer/restTimer.test.tsx`
- `src/plugins/history/summary.ts`, `src/plugins/history/summary.test.ts`
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Data shape (schema version 3)

In `types.ts`:

```ts
export interface WorkoutPause {
  startedAt: IsoDateTime;
  endedAt: IsoDateTime | null;     // null while the workout is paused
  reason: 'paused' | 'reopened';   // 'reopened' is written by fix 18d; this task writes only 'paused'
}

// Workout gains:
pauses: WorkoutPause[];            // oldest first, never overlapping; [] when never paused
```

At most one pause is open (`endedAt: null`), and only on an in-progress workout. A finished workout has none open.

Follow section 6.4 in full: `DATA_SCHEMA_VERSION` 3; Dexie `version(3)` repeats the stores and its `.upgrade()` sets `pauses: []` on every workout; `migrateBackup_v2_to_v3` sets `pauses: []` on every workout; a frozen `__fixtures__/backup-v2.json` (made-up data, written once and never edited) with a test that restores it into version 3; `backup-v1.json` and its tests keep passing. `format.ts` checks `pauses` (an array of the shape above). Say in the pull request that the schema changed.

### 2. Time helpers (`src/core/model/pauses.ts`, new, plain TypeScript)

- `isPaused(workout)`: true when its last pause is open.
- `pausedMs(workout, now)`: total paused time; an open pause counts up to `now`.
- `activeMs(workout, end)`: `end − startedAt − pausedMs(workout, end)`, never below 0.
- `clampPauses(pauses, finishedAt)`: drops pauses that start at or after `finishedAt`, sets `endedAt` to `finishedAt` on any that is open or ends after it.

### 3. Workout service and events

- New events in `src/core/events/types.ts`: `'workout.paused': { workoutId: Id; at: IsoDateTime }` and `'workout.unpaused': { workoutId: Id; at: IsoDateTime }`. They reach plugins through the re-export in `src/plugin-api`, so add a dated line to `src/plugin-api/CHANGELOG.md` (not breaking; API version stays 1).
- `pauseWorkout(workoutId)`: in progress and not paused, else refuse like the other service errors; appends `{ startedAt: now, endedAt: null, reason: 'paused' }`; emits `workout.paused`.
- `unpauseWorkout(workoutId)`: paused, else refuse; sets `endedAt: now`; emits `workout.unpaused`.
- `logSet`: if the workout is paused, end the pause at the new set's `createdAt` in the same transaction, and emit `workout.unpaused` after `set.logged`.
- `finishWorkout`: run `clampPauses` with the finish time in the same transaction.
- `editWorkout` with a new `startedAt`: move every pause by the same amount as the start, as `finishedAt` already is, so the workout time stays the same.
- `startWorkout` writes `pauses: []`.
- History query: `durationSeconds` uses `activeMs`.

### 4. The screen

- `WorkoutHeader.tsx`: the clock shows `formatElapsed(activeMs(workout, now))`, so it stands still while paused. The ⋯ menu gets **Pause workout** above Discard workout, hidden while paused. While paused, a row under the header's top row reads `Paused m:ss` (the open pause's length) with a **Resume** button (accessible name `Resume workout`).
- `LogScreen.tsx`: wire Pause and Resume to the service; refresh on `workout.paused` and `workout.unpaused`.
- `WorkoutDetailScreen.tsx`: the duration uses `activeMs`.

### 5. Plugins

- Rest timer: clear on `workout.paused`, as on `workout.finished`.
- History `summary.ts`: subtract each workout's pauses from its duration (a small helper in the plugin's own folder, since plugins can't import `src/core`).
- CSV `csv.ts`: add `workout_paused_seconds` as the **last** column, so existing spreadsheets keep their columns: the workout's total paused seconds, rounded, `0` when never paused.

## Files to touch

`src/core/model/types.ts`, `src/core/model/schema.ts`, `src/core/model/pauses.ts` and `src/core/model/pauses.test.ts` (new), `src/core/events/types.ts`, `src/plugin-api/CHANGELOG.md`, `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/core/services/historyService.ts`, `src/storage/dexie/db.ts`, `src/integration/workoutServiceDexie.test.ts`, `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/backup-v2.json` (new, frozen), `src/core/backup/__fixtures__/makeFixture.ts`, `src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`, `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenPause.test.tsx` (new), `src/app/screens/WorkoutDetailScreen.tsx`, `src/plugins/rest-timer/restTimer.ts`, `src/plugins/rest-timer/restTimer.test.tsx`, `src/plugins/history/summary.ts`, `src/plugins/history/summary.test.ts`, `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, the CSS file that styles the workout header, `README.md` (User guide: one sentence on Pause), `src/app/help/helpContent.ts` (the same sentence), your STATUS.md row. Other test files only where the new `pauses` field must be added to made-up workouts. No new npm packages.

## Done when

- `pauses.test.ts`: never paused; one closed pause; an open pause counting to `now`; `clampPauses` drops, cuts and closes.
- `services.test.ts`: pause then unpause saves one pause and emits both events; pausing twice or unpausing when not paused is refused; logging a set while paused ends the pause at the set's `createdAt`; Finish while paused closes the pause at the finish time; Finish with an earlier `finishedAt` clamps; moving the start keeps the workout time; `durationSeconds` leaves paused time out.
- Backup: the frozen `backup-v2.json` restores into version 3 with `pauses: []` on every workout; `backup-v1.json` still restores; a file with a bad pause is refused.
- Dexie: an existing version 2 database opens as version 3 with `pauses: []`.
- `LogScreenPause.test.tsx`: Pause shows `Paused 0:00` and Resume, hides Pause in the menu, and the clock stops (fake timers); Resume removes the bar; logging a set removes it; after unmount and mount the workout is still paused.
- Rest timer: a running rest is cleared on `workout.paused`.
- `summary.test.ts` and the workout detail duration leave paused time out.
- `csv.test.ts`: `workout_paused_seconds` is the last header column and is `0` and `300` for made-up workouts without and with a five-minute pause.
- `npm run check`, `npm run build` and `npm run e2e` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout, log a set and let the rest timer run. Open ⋯ and tap **Pause workout**: the bar reads Paused and counts up, the clock at the top stops, and the rest bar goes away with no beep.
2. Close the app fully and open it again: it is still paused.
3. Tap **Resume**: the bar goes away and the clock goes on from where it stopped.
4. Pause again, then log a set without tapping Resume: the pause ends by itself.
5. Finish the workout and open it in History: its time leaves out the paused minutes.

# Fix 18d: Resume a finished workout

Follow-up after version 0.9.0 (Joel, 2026-12-09).
Depends on: 18b, 18c, 31, 34 (each must show `done` in STATUS.md).

The last of three changes to the workout screen (18b pause, 18c Finish button at the bottom, 18d this).

## The problem

Joel tapped Finish too early (2026-12-09). Today a finished workout can be edited in History but not carried on: to log more sets he would have to start a second workout, which splits one session in two. Closing the app is a different case and already works: an in-progress workout reopens where he left it (task 18).

## The design

- **Right after Finish:** the "Workout finished: …" message stays up for 8 seconds and has a **Resume** button.
- **Later the same day:** a finished workout's detail screen (from History or the Calendar) shows a **Resume workout** button above Delete workout, when the workout finished less than 12 hours ago and no other workout is in progress.
- Resuming puts the same workout back in progress, with all its sets, and opens the Log tab on it. No confirmation: it can be undone by tapping Finish workout again.
- **The time between Finish and Resume counts as a pause**, saved with `reason: 'reopened'` (fix 18b's pause list), so the clock and the workout time leave it out.
- The exercises stay in the order they were saved at Finish (the order done, task 37f). Cards marked Done before Finish come back open.
- **At the second Finish**, "Save changes to this routine?" asks only about exercises added, removed or swapped compared with the routine, not about order, since Finish already set the order. If the routine was updated at the first Finish, only newer changes ask.
- **Effort rating:** a one-tap session effort rating after Finish is being planned separately. If it is built before this task, the second Finish shows it again with the first answer selected. If it is built after, its own task covers reopened workouts.

## Read first, and only these

- `docs/logging-screen.md`: section 10
- `docs/data-model.md`: section 4.2 (`Workout` and `WorkoutPause`)
- `docs/plugin-api.md`: section 5.4 (only the changelog rule)
- `src/core/events/types.ts`
- `src/core/model/pauses.ts`
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`
- `src/core/services/routineService.ts` (`diffWithWorkout` only), `src/core/services/routineDiff.test.ts`
- `src/ui/Toast.tsx`
- `src/app/App.tsx` (the events list near line 67)
- `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx`
- `src/app/screens/WorkoutDetailScreen.tsx` and its test
- `src/plugins/history/useRefresh.ts`, `src/plugins/calendar/useRefresh.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Workout service

- New event `'workout.reopened': { workoutId: Id; at: IsoDateTime }`, with a dated line in `src/plugin-api/CHANGELOG.md` (not breaking; API version stays 1).
- `reopenWorkout(workoutId)`, in one transaction: refuse unless the workout is finished and its `finishedAt` is less than 12 hours ago; refuse with `ActiveWorkoutExists` if another workout is in progress; then set `status: 'in_progress'`, `finishedAt: null`, and append the pause `{ startedAt: <the old finishedAt>, endedAt: now, reason: 'reopened' }`. Emit `workout.reopened` after the write. Sets, exercises, name, notes, `localDate` and `routineId` stay as they are.
- Add `isReopened(workout)` to `src/core/model/pauses.ts`: true when it has a pause with `reason: 'reopened'`.

### 2. Routine question

`diffWithWorkout(routineId, workoutId, { ignoreOrder })`: with `ignoreOrder: true` the diff leaves out reordering and keeps added, removed and swapped. `LogScreen.tsx` passes `ignoreOrder: isReopened(workout)`.

### 3. A message with a button (`src/ui/Toast.tsx`)

Add `showActionToast(message, action: { label: string; onClick: () => void }, durationMs = 8000)`. The button is at least 44 points tall; tapping it runs `onClick` and removes the message at once. `showToast` and its callers don't change.

### 4. The screens

- `LogScreen.tsx`: after Finish, show the finished message with `showActionToast` and a **Resume** button that calls `reopenWorkout`. If "Save changes to this routine?" is open when Resume is tapped, close it without changing the routine.
- `WorkoutDetailScreen.tsx`: a **Resume workout** button above Delete workout, shown only when the workout is finished, `finishedAt` is less than 12 hours ago and no workout is in progress. Tapping it reopens the workout and goes to the Log tab.
- Every place that refreshes on `workout.finished` also refreshes on `workout.reopened`: `App.tsx`, `LogScreen.tsx`, `WorkoutDetailScreen.tsx`, and the History and Calendar plugins' `useRefresh.ts`. The rest timer needs nothing.
- Help: add "Finished too early? Tap Resume on the finished message, or Resume workout on the workout in History, within 12 hours." to `helpContent.ts` and the README User guide.

## Files to touch

`src/core/events/types.ts`, `src/plugin-api/CHANGELOG.md`, `src/core/model/pauses.ts`, `src/core/model/pauses.test.ts`, `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/core/services/routineService.ts`, `src/core/services/routineDiff.test.ts`, `src/ui/Toast.tsx` and its CSS, `src/app/App.tsx`, `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenResume.test.tsx` (new), `src/app/screens/WorkoutDetailScreen.tsx` and its test, `src/plugins/history/useRefresh.ts`, `src/plugins/calendar/useRefresh.ts`, `src/app/help/helpContent.ts`, `README.md`, your STATUS.md row. No new npm packages. No change to the stored data shape (fix 18b added `reason: 'reopened'`).

## Done when

- `services.test.ts`: reopening a workout finished 10 minutes ago puts it back in progress with its sets and one `reopened` pause from the old finish to now, and emits `workout.reopened`; it is refused 12 hours after Finish, for an in-progress workout, and when another workout is in progress; finishing again leaves the reopened gap out of the workout time.
- `routineDiff.test.ts`: with `ignoreOrder` a reordered list gives an empty diff, and an added exercise still shows.
- `LogScreenResume.test.tsx`:
  - **From the message:** Finish, tap Resume on the message: the same workout is on screen with its sets, and a new set can be logged on it.
  - **Routine question:** start from a made-up routine A, B, C, log B before A, Finish (the routine question doesn't appear, as today), Resume, Finish: it still doesn't appear. Resume again, add exercise D, Finish: it asks, listing D only.
  - **Dialog closed:** with the routine question open after Finish, tapping Resume closes it and the routine is unchanged.
- Workout detail test: Resume workout shows for a workout finished an hour ago with nothing in progress, not for one finished 13 hours ago, and not while another workout is in progress; tapping it opens the Log tab on that workout.
- History and Calendar no longer list the workout once it is reopened, and list it again after the second Finish.
- `npm run check`, `npm run build` and `npm run e2e` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Log a set and tap **Finish workout**. On the message at the bottom, tap **Resume**: the workout is back, with its sets, and the clock goes on from where it was.
2. Log another set and finish again. Open the workout in History: it shows every set, and its time leaves out the minutes between the two Finishes.
3. Open that workout in History again and tap **Resume workout**: the Log tab opens on it. Finish it again.
4. Start a routine, finish it, resume it and finish it again without changing exercises: the app doesn't ask "Save changes to this routine?".

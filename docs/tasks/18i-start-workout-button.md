# Fix 18i: Start workout button

Follow-up after milestone 10 (Joel, 2026-12-28, "Write the spec"). Mockup: "Start workout button", Claude artifact, Dec 28 (not in the repository), states 1 to 3.
Depends on: 18h, 14a, 51 (each must show `done` in STATUS.md).

Screens, labels and help only. Uses fix 18h's `notStarted`, `beginWorkout` and `workout.begun`. No data change. No new npm packages.

## The design

**A workout that hasn't started** (`workout.notStarted`):

- **Header:** the name (tap to rename) and ⋯ as today. In place of the clock, a small grey pill reading **Not started** (`role="status"`). The ⋯ menu shows only **Discard workout** and **Cancel**: no Pause.
- **Bottom:** where Finish workout sits today (below Add exercise), a full-width primary **Start workout** button, the same size, style and place. Under it, one line of small grey text: **Or just log your first set**.
- Exercise cards, Add exercise, the card menus, Done, the entry rows, the cardio card and its timer all work as today. Logging a set or a piece, or tapping a cardio timer's Start, starts the workout (fix 18h does that in the service; the screen just refreshes on `workout.begun`).
- **Keep screen on** doesn't hold the screen while the workout hasn't started: `useKeepAwake(workout !== undefined && !workout.notStarted)`.
- The 12-hour "Finish this workout or keep going?" question doesn't show for a workout that hasn't started.

**Once it starts**, the screen is exactly as today: the clock in the header (counting from the new start), Pause in the ⋯ menu, Finish workout at the bottom, and the hint line gone. No message, toast or sound: the clock appearing is the signal.

**Labels on the Log screen when no workout is open:**

- "Start empty workout" becomes **New workout**.
- Each routine's "Start" button on the Log screen and on the Routines tab becomes **Open**, since it now opens the workout without starting the clock.

**Help and README**, "Log a workout" section:

- Help: "On Log, tap Start empty workout, or start from a routine." becomes "On Log, tap New workout, or Open beside a routine."
- README step 1: "On the Log tab, tap **Start empty workout** (or start from a routine)." becomes "On the Log tab, tap **New workout** (or **Open** beside a routine)."
- Add right after it, in both: "Add exercises at your own pace: the clock starts when you tap Start workout, or when you log your first set."

## Read first, and only these

- `src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`
- `src/app/screens/LogScreen.tsx` and its tests: `LogScreen.test.tsx`, `LogScreenFinish.test.tsx`, `LogScreenPause.test.tsx`, `LogScreenResume.test.tsx`
- `src/app/screens/RoutinesScreen.tsx`, `src/app/screens/Routines.test.tsx`, `src/app/screens/StartFromRoutine.test.tsx`
- `src/app/pluginUi.test.tsx`: the "Start empty workout" line only
- `src/integration/logScreenDexie.test.tsx`
- `src/ui/styles/components.css`: the `.workout-header` and `.finish-workout` rules (search for them)
- `src/app/help/helpContent.ts`: the "Log a workout" section, and `README.md`: the "Log a workout" steps
- `e2e/helpers.ts`, `e2e/workout.e2e.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

1. **`WorkoutHeader.tsx`**: when `workout.notStarted`, draw `<span class="workout-header__not-started" role="status">Not started</span>` instead of the clock, and leave Pause out of the menu. Keep the 1-second tick (it costs nothing and the clock appears the moment the workout starts).
2. **`LogScreen.tsx`**:
   - Listen for `workout.begun` along with the events it already refreshes on.
   - In the `.finish-workout` block: when not started, a primary **Start workout** button that calls `core.workouts.beginWorkout(workout.id)` through `run`, and under it `<p class="start-hint">Or just log your first set</p>`; otherwise Finish workout as today.
   - The stale check also needs `!workout.notStarted`.
   - `useKeepAwake` as in The design.
   - "Start empty workout" becomes "New workout"; the routine rows' "Start" becomes "Open".
3. **`RoutinesScreen.tsx`**: its "Start" button becomes "Open".
4. **`components.css`** (tokens only): `.workout-header__not-started` (small text, `var(--color-muted)`, a pill on `var(--color-border)`-tinted background with the `--radius` corners, `flex-shrink: 0`, so the header row doesn't wrap at 320 px) and `.start-hint` (`var(--font-size-small)`, `var(--color-muted)`, centered, small top margin).
5. **Help and README** as in The design.
6. **Tests that tapped the old labels** (`'Start empty workout'`, a routine's `'Start'`) change to the new labels, and the e2e helper `startWorkoutWith` taps **New workout**. Tests that pause, finish or check the clock tap **Start workout** first. Don't change what any test checks; list them in the pull request.

## Files to touch

`src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`, `src/app/screens/LogScreen.tsx`, the LogScreen tests above, `src/app/screens/RoutinesScreen.tsx`, `src/app/screens/Routines.test.tsx`, `src/app/screens/StartFromRoutine.test.tsx`, `src/app/pluginUi.test.tsx`, `src/integration/logScreenDexie.test.tsx`, `src/ui/styles/components.css`, `src/app/help/helpContent.ts`, `README.md`, `e2e/helpers.ts`, `e2e/workout.e2e.ts`, your STATUS.md row. No new npm packages.

## Done when

- `WorkoutHeader.test.tsx`: a not-started workout shows "Not started" and no elapsed time, and its menu has Discard but no Pause; a started one shows the clock and Pause as before.
- A new LogScreen test (fake clock): New workout shows "Not started", a Start workout button and the hint, and no Finish workout; tapping Start workout shows the clock and Finish workout, and the hint is gone. A second test: New workout, add an exercise, log a set without Start: the clock and Finish workout show, and the workout's `startedAt` equals the set's `createdAt`. A third: a not-started workout created more than 12 hours ago doesn't show the "Finish this workout or keep going?" question.
- `Routines.test.tsx` and `StartFromRoutine.test.tsx`: Open opens the routine's workout, not started, with its exercises.
- `e2e/workout.e2e.ts`: one new test at iPhone size: tap New workout, add an exercise, see "Not started" and Start workout; tap Start workout and see a clock and Finish workout. The existing e2e tests pass with the new labels.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. On Log, the big button reads **New workout**, and routines show **Open**.
2. Tap **New workout** and add two exercises: the header reads **Not started**, the bottom button reads **Start workout** with "Or just log your first set" under it, and the ⋯ menu has Discard but no Pause.
3. Wait a minute, then tap **Start workout**: the clock starts at 0:00, the bottom button becomes **Finish workout**, and Pause is back in the ⋯ menu.
4. Finish it. Tap **Open** on a routine, wait a minute, and log the first set without tapping Start: the clock starts at 0:00 and Finish workout shows.
5. Open a workout, close the app, and reopen it: it still reads Not started.
6. Finish a workout and export the CSV: its `workout_start` is when you tapped Start or logged the first set, not when you opened it.
7. Check steps 2 and 3 in dark mode (or light): easy to read, and the header stays on one line.

# Fix 18c: Finish button at the bottom

Follow-up after version 0.9.0 (Joel, 2026-12-09).
Depends on: 18b, 37c, 41a (each must show `done` in STATUS.md).

The second of three changes to the workout screen (18b pause, 18c this, 18d resume a finished workout).

## The problem

Joel found that the first exercise card's **Done** button (task 37c) sits just below **Finish** in the header, so a tap meant for Done can land on Finish. He also tapped Finish too early once (2026-12-09; fix 18d lets him resume after that). Finish asks "Finish workout?", but a quick tap through the dialog still ends the workout.

## The design

Finish moves out of the header to the end of the workout, which is where you are when you are done, and the header keeps only what you need during the workout.

- **Header:** workout name (tap to rename), the elapsed clock and ⋯ (Pause workout, Discard workout). No Finish button.
- **Bottom of the list:** after "Add exercise", a full-width primary **Finish workout** button, with clear space between the two (at least 24 points) so neither is tapped for the other.
- Finish works exactly as today: "Finish workout?" to confirm, "Discard empty workout" when there are no sets, then "Save changes to this routine?" when the routine's list changed.
- Nothing else moves. The rest bar and the Paused bar (18b) stay in the header.

## Read first, and only these

- `docs/logging-screen.md`: section 10
- `src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`
- `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx`
- `e2e/workout.e2e.ts`, `e2e/helpers.ts`
- `src/app/help/helpContent.ts` and the "User guide" in `README.md` (the Finish sentence only)

Open other files only if a check fails, and name them in the pull request.

## Build

- `WorkoutHeader.tsx`: remove the Finish button and the `onFinish` prop.
- `LogScreen.tsx`: render `<Button variant="primary">Finish workout</Button>`, full width, after "Add exercise" and calling the same `finish(workout)` as before. Give it room: a gap of at least 24 points above it and enough space below that it clears the tab bar and the home indicator.
- Update every test that taps Finish to find the button by its new name, `Finish workout`. Keep what each test checks.
- Help: change "Tap Finish at the top to save the workout." to "Tap Finish workout at the bottom to save the workout." in `helpContent.ts`, and the same in the README User guide (step 5).

## Files to touch

`src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`, `src/app/screens/LogScreen.tsx`, the CSS file that styles the Log screen, the tests that tap Finish (`src/app/screens/LogScreenFinish.test.tsx`, `src/app/screens/LogScreenDone.test.tsx`, `src/app/screens/StartFromRoutine.test.tsx`, `src/integration/logScreenDexie.test.tsx`, `e2e/workout.e2e.ts`, and any other that fails), `src/app/help/helpContent.ts`, `README.md`, your STATUS.md row. No new npm packages. No change to stored data or `src/plugin-api`.

## Done when

- The header has no Finish button: `WorkoutHeader.test.tsx` finds the name, the clock and the menu and no `Finish` button.
- `LogScreenFinish.test.tsx`: **Finish workout** is the last button in the list, after Add exercise, and every Finish case that passed before passes through it.
- The browser test still logs and finishes a workout and sees it in History and the Calendar.
- `npm run check`, `npm run build` and `npm run e2e` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout: the top shows the name, the clock and ⋯, and no Finish.
2. Log a set and tap **Done** on the first card: nothing else is under your thumb.
3. Scroll to the bottom: **Finish workout** sits below Add exercise with space between them, above the tab bar. Tap it and confirm: the workout is saved as before.

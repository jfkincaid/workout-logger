# Task 15: Active workout screen: start and add exercises

Milestone 2: First logging screen
Depends on: 14 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `src/core/services/workoutService.ts`
- `src/app/coreContext.ts`
- `src/app/hooks/useQuery.ts`
- `src/app/components/ExercisePicker.tsx`
- `src/app/screens/LogScreen.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Log start screen and active workout layout from section 10, without set entry: start empty workout, header (name, elapsed time), exercise cards with names, "Add exercise" opening the picker, and the `<Slot>` placeholders as empty components (the real `Slot` arrives in task 23; use a no-op stub named `Slot` from `src/app/components/SlotStub.tsx`).

## Files to touch

`src/app/screens/LogScreen.tsx`, `src/app/components/WorkoutHeader.tsx`, `src/app/components/ExerciseCard.tsx`, `src/app/components/SlotStub.tsx`, tests.

## Done when

Component test starts a workout and adds two exercises in order.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Start a workout, add Bench Press (Barbell) and Lat Pulldown; close the app from the app switcher; reopen; both are still there.

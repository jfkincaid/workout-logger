# Task 30: Start a workout from a routine

Milestone 4: Routines
Depends on: 18, 29 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `src/core/services/workoutService.ts`
- `src/core/services/routineService.ts`
- `src/app/screens/LogScreen.tsx`
- `src/app/components/ExerciseCard.tsx`
- `src/app/screens/RoutinesScreen.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`workoutService.startWorkout({ routineId })` copies routine items into workout exercises (with `routineItemId`, rest seconds) and sets the workout name to the routine name. Cards show the target hint and "Set 2 of 3". Start buttons on the Log start screen and Routines tab.

## Files to touch

`src/core/services/workoutService.ts`, `src/app/screens/LogScreen.tsx`, `src/app/components/ExerciseCard.tsx`, `src/app/screens/RoutinesScreen.tsx`, tests.

## Done when

Tests show the copy, targets and that editing the workout never touches the routine.

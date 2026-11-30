# Task 18: Finish, discard and resume

Milestone 2: First logging screen
Depends on: 17 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `docs/storage-and-backup.md`: section 6.2
- `src/app/screens/LogScreen.tsx`
- `src/app/components/WorkoutHeader.tsx`
- `src/core/services/workoutService.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Finish with confirm, "Discard empty workout" when no sets, Discard from the header menu with confirm, a short finished summary toast (exercises and working sets), and the boot rule from 6.2 (resume; ask after 12 hours).

## Files to touch

`src/app/screens/LogScreen.tsx`, `src/app/components/WorkoutHeader.tsx`, `src/app/components/StaleWorkoutDialog.tsx`, tests.

## Done when

Tests cover finish, discard, empty-workout path and the 12-hour prompt with a fake clock.

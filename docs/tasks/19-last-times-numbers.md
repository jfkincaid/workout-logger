# Task 19: Last time's numbers

Milestone 2: First logging screen
Depends on: 16 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `docs/plugin-api.md`: section 5.1, ExercisePerformance type only
- `src/storage/repository.ts`
- `src/app/components/ExerciseCard.tsx`
- `src/app/components/SetEntryRow.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Core `historyService.lastPerformance(exerciseId, { beforeWorkoutId })` (most recent finished workout before the current one that has sets of this exercise). Show the "Last time" line on each card (working sets only, up to 4, then "…"), and use it for prefill when the card has no sets yet.

## Files to touch

`src/core/services/historyService.ts` (only `lastPerformance` for now), test, `src/app/components/ExerciseCard.tsx`, `src/app/components/SetEntryRow.tsx`.

## Done when

Tests cover no history, history across several workouts, warm-ups excluded from the line, the current workout excluded.

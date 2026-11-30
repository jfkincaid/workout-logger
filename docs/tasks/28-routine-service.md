# Task 28: Routine service

Milestone 4: Routines
Depends on: 13 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.2
- `src/storage/repository.ts`
- `src/core/services/workoutService.ts` (for the service pattern)
- `src/core/index.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`routineService`: create (name), rename, add item, remove item, move item, set targets and rest on an item, archive, unarchive, list (archived hidden), duplicate. Emits `routine.changed`.

## Files to touch

`src/core/services/routineService.ts`, `src/core/index.ts`, test.

## Done when

Tests cover order after moves and removes, name validation, archive.

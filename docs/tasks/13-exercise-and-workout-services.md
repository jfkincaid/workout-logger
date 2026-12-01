# Task 13: Exercise and workout services

Milestone 1: Core data layer
Depends on: 8, 9, 10, 12 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.1, 4.2
- `docs/storage-and-backup.md`: section 6.2
- `docs/plugin-api.md`: section 5.1, CoreEvents block
- `src/storage/repository.ts`
- `src/core/events/eventBus.ts`
- `src/core/events/types.ts`
- `src/core/services/settingsService.ts`
- `src/core/model/*.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`exerciseService` (list for picker with archived hidden, get, create custom, edit custom, archive, unarchive; built-ins can be archived but not renamed). `workoutService`: `startWorkout({ routineId?: null })` (refuses if one is active), `getActive`, `addExercise(workoutId, exerciseId, { afterWorkoutExerciseId? })`, `removeExercise`, `swapExercise` (only with no sets, else throws `SwapNotAllowed`), `moveExercise(up|down)`, `setRestSeconds`, `logSet(workoutExerciseId, { weight, reps, rir, kind })` (computes `order`, `exerciseId`, timestamps, unit from settings), `editSet` (updates `updatedAt`, never `createdAt`), `deleteSet` (reorders the rest), `renameWorkout`, `finishWorkout`, `discardWorkout`, `effectiveRestSeconds(workoutExerciseId)` (workout exercise, then routine item, then `core.defaultRestSeconds`). Each emits its event from 5.1 after the write. Multi-record changes use transactions. Wire both into a `createCore({ repository, platform, clock })` factory in `src/core/index.ts`.

## Files to touch

`src/core/services/exerciseService.ts`, `src/core/services/workoutService.ts`, `src/core/index.ts`, tests.

## Done when

Tests cover the single active workout rule, set order after deletes, swap rule, validation errors, every event firing once with the right payload after commit, and that a failing write emits nothing.

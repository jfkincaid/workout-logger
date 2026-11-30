# Task 31: "Save changes to this routine?"

Milestone 4: Routines
Depends on: 30 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `src/core/services/routineService.ts`
- `src/core/services/workoutService.ts`
- `src/app/screens/LogScreen.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`routineService.diffWithWorkout(routineId, workoutId)` returning added, removed, swapped and reordered exercises (sets and weights are not routine changes). On finish, if the diff is not empty, ask "Save changes to this routine?" listing the changes in plain words, with "Save to routine" and "Keep routine as is". Yes rebuilds the routine items from the workout's exercise list, keeping targets and rest for items that stayed (matched by `routineItemId`) and no targets for new ones. Skip the question if the routine was archived or deleted meanwhile.

## Files to touch

`src/core/services/routineService.ts`, `src/app/components/SaveRoutineChangesDialog.tsx`, `src/app/screens/LogScreen.tsx`, tests.

## Done when

Tests cover no change (no question), each kind of change, Yes and No outcomes.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Start Push Day, swap one exercise before logging it, add one, finish, answer No: the routine is unchanged; repeat and answer Yes: the routine shows the new list.

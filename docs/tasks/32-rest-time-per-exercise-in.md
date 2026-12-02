# Task 32: Rest time per exercise in the UI

Milestone 5: Rest timer
Depends on: 17, 29 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `src/core/services/workoutService.ts`
- `src/app/components/ExerciseCardMenu.tsx`
- `src/app/components/RoutineItemRow.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

"Set rest time" in the card menu and the routine item row (picker with 0:30 steps from 0:30 to 5:00, plus "Default"). `set.logged` already carries `restSeconds` from `effectiveRestSeconds`.

In the routine item row, fix 29a's layout stays: the rest control replaces the `Rest (sec)` box in the same third column of `.routine-item__fields`, keeps the small `Rest` label above it, shows the chosen time (for example `1:30`) or `Default`, and must not make the row wider than a 320 px screen.

## Files to touch

`src/app/components/RestTimePicker.tsx`, `src/app/components/ExerciseCardMenu.tsx`, `src/app/components/RoutineItemRow.tsx`, tests.

## Done when

Tests show the effective rest order (workout exercise, routine item, default).

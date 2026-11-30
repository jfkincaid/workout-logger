# Task 17: Edit and delete sets; reorder, swap and remove exercises

Milestone 2: First logging screen
Depends on: 16 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `src/app/components/ExerciseCard.tsx`
- `src/app/components/SetList.tsx`
- `src/core/services/workoutService.ts`
- `src/ui/Sheet.tsx`
- `src/ui/ConfirmDialog.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Tap a logged set to open an edit sheet (weight, reps, RIR, kind, Delete with confirm). Card ⋯ menu: Swap (picker; disabled with explanation when sets exist, offering "Add another exercise after this one"), Move up, Move down, Remove (confirm when it has sets).

## Files to touch

`src/app/components/SetEditSheet.tsx`, `src/app/components/ExerciseCardMenu.tsx`, `src/app/components/ExerciseCard.tsx`, tests.

## Done when

Tests cover edit, delete with renumbering, swap blocked with sets, move, remove.

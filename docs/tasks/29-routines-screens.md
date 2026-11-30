# Task 29: Routines screens

Milestone 4: Routines
Depends on: 14, 28 (each must show `done` in STATUS.md)

## Read first, and only these

- `src/core/services/routineService.ts`
- `src/app/components/ExercisePicker.tsx`
- `src/app/hooks/useQuery.ts`
- `src/app/screens/RoutinesScreen.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Routines tab listing routines with exercise counts and "Start"; "New routine"; routine editor (rename, add exercises with the picker, reorder, remove, set target sets and reps and rest per item, archive with confirm, duplicate).

## Files to touch

`src/app/screens/RoutinesScreen.tsx`, `src/app/screens/RoutineEditScreen.tsx`, `src/app/components/RoutineItemRow.tsx`, tests.

## Done when

Component test builds "Push Day" with three exercises and reorders one.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Make "Push Day" with Bench Press (Barbell), Shoulder Press (Dumbbell), Triceps Pushdown (Cable).

# Task 14: Core context, useQuery and exercise picker

Milestone 2: First logging screen
Depends on: 6, 13 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/architecture.md`: section 3.1
- `src/core/index.ts`
- `src/core/services/exerciseService.ts`
- `src/main.tsx`
- `src/ui/` (file names only, open the components you use)

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`main.tsx` boots storage, seeds, creates core, and provides it through a Preact context (`useCore()`). `useQuery(fn, deps, { events })` runs `fn`, re-runs when any listed core event fires, and returns `{ data, loading, error }`. `ExercisePicker` bottom sheet: search box (matches words in any order, case-insensitive), equipment and muscle filter chips, recently used exercises first (from the last 10 workouts), tap to choose.

## Files to touch

`src/main.tsx`, `src/app/coreContext.ts`, `src/app/hooks/useQuery.ts`, `src/app/components/ExercisePicker.tsx`, tests.

## Done when

`useQuery` test re-runs on an event; picker test filters "bench db" to "Bench Press (Dumbbell)".

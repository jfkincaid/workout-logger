# Task 34: Workout detail and editing (core)

Milestone 6: History and editing past workouts
Depends on: 17, 21, 23 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `docs/plugin-api.md`: section 5.1, CoreEvents and SlotName
- `src/core/services/workoutService.ts`
- `src/core/services/historyService.ts`
- `src/app/components/ExerciseCard.tsx`
- `src/app/components/SetEditSheet.tsx`
- `src/app/components/ExercisePicker.tsx`
- `src/plugin-host/Slot.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`#/workout/:id` screen for any workout: date, start time, duration, name, notes, exercises with sets. "Edit" mode reusing the card, set edit sheet and picker: change sets, add and delete sets, add, remove, reorder exercises, change name, notes, start date and time (recomputes `localDate`), and "Delete workout" with confirm. Service methods in `workoutService` for editing finished workouts emit `workout.edited` (and `workout.deleted`). `workoutDetail.footer` slot.

Review note (milestone 1): `workoutService` finds a workout exercise by scanning every finished workout, because the repository has no lookup by id. Editing old workouts after years of data could be slow, so consider adding `getWorkoutExercise(id)` to the repository (interface, contract test, Dexie, `testRepo`) as part of this task, and say so in the pull request.

## Files to touch

`src/app/screens/WorkoutDetailScreen.tsx`, `src/core/services/workoutService.ts`, components reused, tests.

## Done when

Tests cover editing a finished workout's set, moving its date across a day, deleting it.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Open last week's workout, change one weight, go back: the change shows in History.

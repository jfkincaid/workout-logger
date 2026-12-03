# Task 37: Library screen and custom exercises

Milestone 8: Exercise library and custom exercises
Depends on: 14, 23, 36a (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.1, 4.2 (including the paragraph on `weightMeans` and `sides`)
- `src/core/services/exerciseService.ts`
- `src/app/components/ExercisePicker.tsx`
- `src/plugin-host/extensionPoints.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Library (from More): search and filters like the picker, sections for built-in and custom, an "Archived" toggle. Exercise screen: name, equipment, muscles, notes, and a "History" link if the history plugin is active (the app asks the plugin host whether a screen `exercise` from plugin `history` is registered). Create and edit custom exercises (name, equipment, primary and secondary muscles, notes); duplicate-name warning. The form also sets the two loading choices from task 36a, each as a two-way segmented control: "Weight is" Total (default) or Each side (help text: "Each side: one dumbbell, one cable stack or one side of a plate-loaded machine."), and "Done" Both sides together (default) or One side at a time (help text: "Reps count per side."). They map to `weightMeans` and `sides` through the exercise service. When editing an exercise that already has sets, show one line of help: "This changes how this exercise's past sets read." The exercise screen shows both for every exercise, read-only for built-ins ("Weight: each side", "One side at a time"; nothing shown for the defaults). These settings live only here, never on the logging screen. Archive and unarchive with confirm; archived exercises leave the picker but stay in history and routines (routines show "(archived)"). "Create custom exercise" also available at the bottom of the picker.

## Files to touch

`src/app/screens/LibraryScreen.tsx`, `src/app/screens/ExerciseEditScreen.tsx`, `src/app/components/ExercisePicker.tsx`, `src/core/services/exerciseService.ts`, tests.

## Done when

Tests cover create, edit, archive hiding from the picker, history still naming the archived exercise, and creating and editing a custom exercise with "Each side" and "One side at a time" (stored as `weightMeans: 'each'` and `sides: 'unilateral'`, and back to the defaults removing them).

# Task 37: Library screen and custom exercises

Milestone 8: Exercise library and custom exercises
Depends on: 14, 23 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.1, 4.2
- `src/core/services/exerciseService.ts`
- `src/app/components/ExercisePicker.tsx`
- `src/plugin-host/extensionPoints.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Library (from More): search and filters like the picker, sections for built-in and custom, an "Archived" toggle. Exercise screen: name, equipment, muscles, notes, and a "History" link if the history plugin is active (the app asks the plugin host whether a screen `exercise` from plugin `history` is registered). Create and edit custom exercises (name, equipment, primary and secondary muscles, notes); duplicate-name warning. Archive and unarchive with confirm; archived exercises leave the picker but stay in history and routines (routines show "(archived)"). "Create custom exercise" also available at the bottom of the picker.

## Files to touch

`src/app/screens/LibraryScreen.tsx`, `src/app/screens/ExerciseEditScreen.tsx`, `src/app/components/ExercisePicker.tsx`, `src/core/services/exerciseService.ts`, tests.

## Done when

Tests cover create, edit, archive hiding from the picker, history still naming the archived exercise.

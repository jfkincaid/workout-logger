# Task 16: Set entry and logging

Milestone 2: First logging screen
Depends on: 15 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/logging-screen.md` (all of it)
- `docs/ios-and-pwa.md`: section 7, the iOS input notes
- `src/app/components/ExerciseCard.tsx`
- `src/core/services/workoutService.ts`
- `src/ui/NumberField.tsx`
- `src/ui/Chip.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

The entry row and logged set list from section 10 (weight and reps steppers, RIR chips, warm-up chip, Log set, prefill from the previous set in this card). Saving goes straight to `workoutService.logSet`.

## Files to touch

`src/app/components/SetEntryRow.tsx`, `src/app/components/SetList.tsx`, `src/app/components/ExerciseCard.tsx`, tests.

## Done when

Component tests: logging shows the set, a warm-up set shows "W", RIR `–` saves null, prefill copies the last set.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Log three sets; force-close the app between the second and third; all logged sets are there on reopen; the keyboard shows a decimal pad for weight and numbers for reps; nothing zooms in.

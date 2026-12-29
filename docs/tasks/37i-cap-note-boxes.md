# Fix 37i: Cap note boxes at 2,000 characters

Follow-up from fix 24b (Joel, 2026-12-29). Restore now refuses a backup holding a note over 20,000 characters, but the note boxes have no limit, so a very long pasted note would leave a phone whose own backup can't be restored. Joel chose a 2,000 character cap on the boxes.
Depends on: nothing.

Screen limit only: no schema version change, no migration, no service or restore change. Restore keeps accepting up to 20,000. No new npm packages. No Help or README change (no control is added, moved or renamed).

## Read first, and only these

- `src/core/model/validation.ts`: the `NAME_*` constants only
- `src/app/components/ExerciseNoteSheet.tsx`, `src/app/components/ExerciseNote.test.tsx`
- `src/app/screens/WorkoutDetailScreen.tsx` (the "Workout notes" box), `src/app/screens/WorkoutDetail.test.tsx`
- `src/app/screens/ExerciseEditScreen.tsx` (the "Notes" box), `src/app/screens/Library.test.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

1. Add `export const NOTES_MAX_LENGTH = 2000;` to `validation.ts`, next to the `NAME_*` constants.
2. Set `maxLength={NOTES_MAX_LENGTH}` on the three note boxes: the exercise note sheet, the workout's **Notes** on its detail page, and **Notes** on the exercise edit screen. No counter and no message; the box stops taking text.
3. A note already over 2,000 characters stays as it is: never cut it in code.

## Files to touch

`src/core/model/validation.ts`, the three screen files and their three test files above, your STATUS.md row.

## Done when

- Each of the three test files checks that its note box has `maxlength="2000"`.
- One test shows a note of 2,001 characters that is already stored appears whole in its box.
- `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Copy a long piece of text (more than a screen or two, such as a long article).
2. Start a workout, add an exercise, tap **⋯**, then **Add note**, and paste. The box keeps only the first part (2,000 characters). Tap **Cancel**, then discard the workout.

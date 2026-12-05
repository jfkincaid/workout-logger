# Task 37c: Done button on exercise cards

Milestone 9: iPhone polish and version 1.0
Depends on: 17, 18, 31, 36a (each must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-05), not a fix. It is numbered 37c so it is built first in milestone 9, after milestone 8's follow-up 37b and before task 38, without renumbering tasks 38 to 41.

## The problem

During a workout a finished exercise stays where it is. To reach the next one Joel scrolls past it, or moves cards one step at a time with Move up and Move down.

## The design

- Each open card gets a **Done** button. Tapping it folds the card to one line and drops it to the bottom of the list.
- The cards not marked done keep their saved order above the folded ones, so the first one not done is at the top, ready to log. After a tap on Done, bring that card into view.
- Tapping a folded card **reopens** it: it unfolds back in its saved place, as before, for another set.
- Done is **display only**. It never changes a workout exercise's `order` or any other stored workout record. So it can't set off "Save changes to this routine?" (task 31), and past workouts look the same.
- Done state **survives a reload** mid-workout (resume, task 18), so Joel doesn't lose his place. It is kept in a core setting, not on the workout records, so no schema change and no migration.

## Read first, and only these

- `docs/logging-screen.md`: section 10
- `docs/data-model.md`: section 4.3
- `src/core/services/settingsService.ts`, `src/core/services/settingsService.test.ts`
- `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx` (for the test setup)
- `src/app/components/ExerciseCard.tsx`, `src/app/components/ExerciseCardMenu.tsx`
- `src/ui/loading.ts` (use `setText`; don't change it)

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. The setting

In `settingsService.ts`, add a core setting `doneExercises` (key `core.doneExercises`):

```ts
doneExercises: { workoutId: Id; workoutExerciseIds: Id[] } | null;   // default null
```

`workoutExerciseIds` lists the cards marked done, in the order they were marked (the last one marked is at the bottom). Add its validator: `null`, or an object with a string `workoutId` and an array of strings. Backups carry it like any other setting; no backup code changes.

Reading it on the Log screen: treat it as empty when it is `null` or its `workoutId` isn't the workout on screen, and ignore ids no longer in the workout. So a value left over from an older workout or a restored backup does nothing.

### 2. Display order (`src/app/doneOrder.ts`, new, plain TypeScript)

- `displayOrder(cards, doneIds)`: the cards not done in saved `order`, then the done ones in `doneIds` order. Ids not in `cards` are skipped.
- `markDone(doneIds, id)` and `reopen(doneIds, id)`: return a new list (marking again moves the id to the end; reopening removes it).

### 3. The cards

- **Open card** (`ExerciseCard.tsx`): a small secondary **Done** button in the card's top row, left of ⋯. Accessible name `Done with <exercise name>`. Shown on every open card, with or without sets (so an exercise can be skipped).
- **Folded card** (new `src/app/components/DoneCard.tsx`): one row, at least 44 points tall, that is a button with accessible name `Reopen <exercise name>`. It shows a check mark, the exercise name, then the working sets in secondary text, each from `setText` and joined with `, ` (for example `185 × 8, 185 × 7`, or `50 each × 8`). Warm-ups are left out. With no working sets it reads `No working sets`. Text that doesn't fit is cut with `…`. No ⋯ menu, no entry row, no "Last time" line.

### 4. The Log screen (`LogScreen.tsx`)

- Read the setting for the workout on screen and render cards with `displayOrder`. "Add exercise" stays at the very bottom; a newly added card is open, so it shows above the folded ones.
- Done: write the setting with `markDone`, then fold the card and bring the first open card into view (`scrollIntoView` with `block: 'start'`, below the sticky top bar; don't scroll if it is already fully in view).
- Reopen: write the setting with `reopen`. The card opens in its saved place with the entry row prefilled as usual (section 10).
- Move up and Move down act on the open cards as Joel sees them: the card swaps with the open card above or below it, passing over any folded cards in the saved order (call `moveExercise` as many times as that takes). Move up is disabled on the top open card and Move down on the last open card.
- Remove: also drop the id from the setting.
- Finish and Discard (including from the 12-hour dialog): set the setting back to `null` after the workout is finished or discarded.
- Nothing else changes: the rest timer, logging, the set edit sheet and the routine question work as today.

## Files to touch

`src/core/services/settingsService.ts`, `src/core/services/settingsService.test.ts`, `src/app/doneOrder.ts` and `src/app/doneOrder.test.ts` (new), `src/app/components/DoneCard.tsx` (new), `src/app/components/ExerciseCard.tsx`, `src/app/components/ExerciseCardMenu.tsx` (only if the move buttons need the new first/last rule), `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenDone.test.tsx` (new), your STATUS.md row. No new npm packages. No change to stored workout records, `DATA_SCHEMA_VERSION`, backup code or `src/plugin-api`.

## Done when

- `doneOrder.test.ts`: order with none, some and all done; marking twice moves to the end; reopen; unknown ids skipped.
- `settingsService.test.ts`: the default is `null`; a good value round-trips; a bad value is refused like the other keys.
- `LogScreenDone.test.tsx`, with a workout of three exercises A, B, C:
  - **Fold and move:** Done on A leaves B, C open and A folded at the bottom, showing its working sets (`185 × 8, 185 × 7`) and no entry row.
  - **Next rises:** after Done on A, B is the first card; Done on B gives C, A, B.
  - **Reopen:** tapping folded A opens it in its saved place (A, C, then folded B) and a set can be logged on it.
  - **Saved order unchanged:** after Done on A and B, every workout exercise's `order` in the repository is what it was.
  - **No routine prompt:** start from a made-up routine with A, B, C, Done on A, log a set on each, Finish: "Save changes to this routine?" does not appear.
  - **Survives resume:** Done on A, unmount and mount the Log screen again with the same workout in progress: A is still folded at the bottom.
  - **Move past a folded card:** saved order A, B, C with B done; Move up on C gives C, A, then folded B, and Move up is disabled on the top card.
  - **Cleared:** after Finish the setting is `null`, and a value whose `workoutId` is another workout folds nothing.
- `npm run check` and `npm run build` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout with three exercises and log a set on the first. Tap **Done** on it: it folds to one line at the bottom showing its sets, and the second exercise is at the top.
2. Close the app fully and open it again from the home screen icon: the folded card is still folded at the bottom.
3. Tap the folded card: it opens back in its place and you can log another set.
4. Start a routine, mark its first exercise Done, log a set on each and Finish: the app doesn't ask "Save changes to this routine?".

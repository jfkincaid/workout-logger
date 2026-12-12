# Fix 18f: Notes on each exercise in a workout

Follow-up after version 0.9.0 (Joel, 2026-12-12).
Depends on: 3d, 17, 34, 37c, 18e (each must show `done` in STATUS.md).

A planned addition, not a fix. Named 18f so it is built right after 18e: both change the workout's detail screen, the CSV and the Help words, and this task's CSV column goes after 18e's two.

No stored data shape changes. `WorkoutExercise` already has `notes?: string` (section 4.2), backups already carry it, and the round-trip fixture already has one (fix 24a). Nothing writes it yet. So: no schema version, no migration, no plugin API change.

## The problem

Joel wants to jot a note on an exercise during a workout, such as "seat at 4" or "left shoulder twinged on set 3", and have it in the CSV.

## The design

- **During a workout:** the exercise card's ⋯ menu gets **Add note** (or **Edit note** when the card has one), after Set rest time and before Remove. It opens a sheet titled `Note for Leg Press` (the exercise's name) with one text box (3 rows, sentence capitals) holding the current note, and **Save** and **Cancel**. Save stores it at once and closes the sheet; saving an empty box removes the note.
- **On the card:** when there is a note, it shows in small grey text right under the card's name row, above "Last time", keeping its line breaks. With no note, nothing shows. Folded (Done) cards don't show it.
- **Afterwards:** the workout's detail page shows each exercise's note under its name. In Edit mode the page already uses the same exercise card, so its ⋯ menu edits the note the same way; that emits `workout.edited` like any change to a finished workout.
- **Swap** keeps the note (swap is only offered before any set is logged). **Remove** deletes it with the exercise. Notes never go into a routine, and "Save changes to this routine?" ignores them.
- **CSV:** a new last column `exercise_note`, after 18e's `session_effort_at`. The CSV has one row per set, so the note repeats on every set row of that exercise; it is empty when there is none. An exercise with a note but no sets has no rows, so its note isn't in the CSV (it is in the JSON backup).
- Not in this task: showing last time's note beside "Last time". It could come later; Joel didn't ask for it.

## Read first, and only these

- `docs/logging-screen.md`: section 10
- `docs/storage-and-backup.md`: section 6.5 (header already updated)
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`
- `src/app/components/ExerciseCard.tsx`, `src/app/components/ExerciseCardMenu.tsx`, `src/app/components/ExerciseCardMenu.test.tsx`
- `src/ui/Sheet.tsx`, `src/ui/index.ts`
- `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`
- `src/app/help/helpContent.ts`, and the "Log a workout" and "Export to a spreadsheet (CSV)" sections of `README.md`
- The card rules in `src/ui/styles/components.css` (search for `card__last`)

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Workout service

Add to the `WorkoutService` interface and implementation, next to `setRestSeconds`:

```ts
/** Sets a workout exercise's note; text is trimmed, and an empty note removes the key. */
setExerciseNote(workoutExerciseId: Id, note: string): Promise<void>;
```

Copy `setRestSeconds`: one transaction, `requireWorkoutExercise`, `putWorkoutExercise`, then `noteEdit` (so a finished workout is stamped and emits `workout.edited`; an in-progress one doesn't). Trim the text; when it is empty, delete `notes` (never store `''` or `undefined`). No length limit, like the workout's own notes.

### 2. The note sheet (`src/app/components/ExerciseNoteSheet.tsx`, new)

Props: `open`, `exerciseName`, `note: string` (current, `''` for none), `onSave(text: string)`, `onClose()`. Uses the shared `Sheet`, title `Note for {exerciseName}`. A `<textarea>` with `aria-label="Note"`, `rows={3}`, `autocapitalize="sentences"`, starting with the current note each time the sheet opens. **Save** (primary) calls `onSave` with the box's text; **Cancel** calls `onClose`. Nothing else.

### 3. The card and its menu

- `ExerciseCardMenu.tsx`: new props `hasNote: boolean` and `onNote()`. A button `Add note` (or `Edit note` when `hasNote`), placed after the Set rest time row and before Remove.
- `ExerciseCard.tsx`: keep the note in state from `item.notes`. The menu's `onNote` closes the menu and opens the note sheet; Save calls `core.workouts.setExerciseNote(item.id, text)` through the card's existing `run`, then updates the shown note and calls `onChanged?.()`. When the note is not empty, show `<p class="card__note">` under the `card__head` row with a visually hidden `Note: ` before the text.
- CSS: `.card__note` like `.card__last` (small, grey) plus `white-space: pre-wrap` and `overflow-wrap: anywhere`, so line breaks show and a long word doesn't widen the card at 320 px.

### 4. The workout's detail page

In view mode, each exercise's card shows the note under its name with the same `card__note` paragraph. Edit mode needs nothing new: it renders `ExerciseCard`, which brings the menu item.

### 5. CSV (section 6.5)

In `csv.ts`, add `'exercise_note'` as the new **last** column of `SETS_CSV_HEADER`, after `'session_effort_at'` (fix 18e), and write the set's workout exercise's `notes` there. `csvField` already quotes commas, quotes and line breaks; don't change it. No other column moves.

### 6. README and Help

- README CSV section: add `exercise_note` to the end of the column list, and the line: `` `exercise_note` is the note you added to that exercise in the workout, repeated on each of its sets; empty when there is none. ``
- Help (`helpContent.ts`) "Log a workout" section and the README's "Log a workout" section: add `To jot something down, like a seat setting, tap ⋯ on an exercise and choose Add note. The note shows under the exercise's name and in the CSV.`

## Files to touch

`src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/app/components/ExerciseNoteSheet.tsx` (new), `src/app/components/ExerciseNote.test.tsx` (new), `src/app/components/ExerciseCard.tsx`, `src/app/components/ExerciseCardMenu.tsx`, `src/app/components/ExerciseCardMenu.test.tsx`, `src/ui/styles/components.css`, `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`, `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `src/app/help/helpContent.ts`, `README.md` (the two sections only), any existing test whose exact list of menu buttons now fails (name it in the pull request), your STATUS.md row. No new npm packages.

## Done when

- `services.test.ts`: `setExerciseNote` saves trimmed text on an in-progress workout with no `workout.edited`; on a finished workout it saves and emits `workout.edited` once; `''` and `'   '` remove the `notes` key; an unknown id throws `NotFoundError`; `swapExercise` keeps the note.
- `ExerciseCardMenu.test.tsx`: the menu shows `Add note` with no note and `Edit note` with one, between Set rest time and Remove.
- `ExerciseNote.test.tsx` (on a workout in progress):
  - **Add mid-workout:** open the card's menu, tap Add note, type `Seat at 4`, Save: the workout exercise is saved with that note and it shows under the name.
  - **Edit:** Edit note opens with `Seat at 4` in the box; changing it and saving shows the new text.
  - **Clear:** emptying the box and saving removes the note and its line.
  - **Cancel:** changes nothing.
- `WorkoutDetail.test.tsx`: a finished workout's exercise note shows in view mode; in Edit mode, changing it through the card's menu saves it, emits `workout.edited`, and the new text shows after Done.
- `csv.test.ts`: the last header column is `exercise_note`, with `session_effort_at` before it; an exercise with the note `Seat 4, "high"` + line break + `feet low` writes it on each of its set rows exactly as `"Seat 4, ""high""\nfeet low"` (with the real line break inside the quotes); another exercise's rows have it empty.
- `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout, add an exercise, tap its **⋯**, then **Add note**. Type `Seat at 4` and tap **Save**: the note shows in small grey text under the name.
2. Tap **⋯** again: it reads **Edit note**. Change the note, add a second line, Save: both lines show, and the card is no wider than the screen.
3. Log a set and finish. Open the workout in History: the note shows under the exercise's name. Tap **Edit**, change the note through **⋯**, tap **Done**: the new note shows.
4. Export the sets CSV and open it: the last column is `exercise_note`, with the note on each set row of that exercise.

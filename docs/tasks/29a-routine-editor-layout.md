# Fix 29a: Routine editor layout, RIR row fit and "Last time" wording

Follow-up to task 29, found on Joel's iPhone on 2026-12-02 during milestone 4.
Depends on: nothing new (tasks 29 and 30 are done). Styling and small markup changes, in three parts:

- Part A: the routine editor screen (Routines tab, then a routine).
- Part B: the logging screen's RIR chip row, which is wider than the exercise card.
- Part C: the logging screen's "Last time" line writes RIR as `@N`; it becomes `RIR N`.

Parts B and C touch the logging screen too, so this fix is not only the routine editor.

## The problem

**Part A.** The routine editor has no styles of its own, so on a 375 px wide iPhone:

- Each exercise's Sets, Reps and Rest (sec) boxes sit in one row that is wider than the screen, so the whole page scrolls sideways and the Rest box is only seen after scrolling. The row is a `Stack row` of three `<label>`s whose inputs keep the browser's default width and never shrink.
- The Move up, Move down and Remove buttons share a row that is too narrow, so "Move up" and "Move down" wrap onto two lines and Remove is pushed off the edge.
- The exercise list keeps its bullets and the list's left indent, which costs width.
- "Name" sits glued to the left of its box, right under the "Back to routines" link.

**Part B.** On the active workout screen, the RIR row (`0` to `5` plus `–`) sticks out past the card's right edge: the `–` chip is partly outside the card. Each chip is at least 44 px wide, so seven chips and six 4 px gaps need 332 px, but a card on a 375 px screen has about 309 px inside it (375 minus the app's 16 px side padding, the card's 16 px padding and its 1 px border, each side), and about 254 px on a 320 px screen.

**Part C.** The "Last time" line reads `Last time (Nov 26): 185×8 @2, 185×7 @1`. Most lifting apps use `@` for RPE (how hard the set felt, 10 being the hardest), so `@4` can read as a very easy set. Our logged-set rows already write `RIR 2`, so the line should match: `Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1`. Section 10 in `docs/logging-screen.md` already shows the new wording.

Saved data is fine; this is only how the screens look.

## Read first, and only these

- `src/app/components/RoutineItemRow.tsx`
- `src/app/screens/RoutineEditScreen.tsx`
- `src/app/screens/Routines.test.tsx`
- `src/ui/Icon.tsx`
- `src/ui/IconButton.tsx`
- `src/ui/styles/tokens.css`
- `src/ui/styles/components.css` (the `.btn`, `.icon-btn`, `.card`, `.setting-row` rules are the ones to copy from, and the "Logging screen" section for Part B)
- `src/app/components/ExerciseCard.tsx` (lines 20 to 45, `lastTimeText`)
- `src/app/components/LastTime.test.tsx`
- `src/integration/logScreenDexie.test.tsx` (only the line that checks the "Last time" text)
- `src/app/components/SetEntry.test.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

### Part A: routine editor

Put all new CSS in a "Routine editor" section at the end of `src/ui/styles/components.css`. Use only the tokens in `tokens.css` for colors, spacing, sizes and radius: no hex or rgb values, so light and dark themes both work.

1. **No bullets.** Give the exercise `<ul>` in `RoutineEditScreen.tsx` the class `routine-items`: `list-style: none`, no margin, no padding, a `--space-3` gap between items. Keep the `<ul>` and its `aria-label` (tests use it).
2. **One box per exercise.** Each `<li>` in `RoutineItemRow.tsx` gets the class `routine-item`, styled like the logging screen's `.card`: surface background, 1 px border, `--radius` corners, `--space-3` padding, and its parts spaced by gaps, not default margins. The exercise name stays on its own line at the top and may wrap.
3. **Three boxes that fit.** Replace the `Stack row` around the three fields with a `<div class="routine-item__fields">`: CSS grid `repeat(3, minmax(0, 1fr))` with a `--space-2` gap. Each field is a `<label class="routine-item__field">` laid out as a column: a small muted label on top (`--font-size-small`, `--color-muted`, centered, in a span with class `routine-item__label`), then the input. Inputs: `width: 100%`, `min-width: 0`, `box-sizing: border-box`, at least `--tap` tall, centered text, 1 px border, `--radius`, surface background, font size at least 16 px (iOS zooms in below that). Keep the visible label words `Sets`, `Reps` and `Rest (sec)`, and keep each input's `aria-label` (`Sets for <exercise>` and so on) and `inputMode="numeric"` exactly as they are.
4. **Compact move and remove row.** Replace the second `Stack row` with `<div class="routine-item__actions">`: one flex row, centered vertically, `--space-2` gap.
   - Move up and Move down become `IconButton`s with new `up` and `down` icons. Add them to `Icon.tsx` as simple chevrons in the same style as the others (for example `up: 'M6 15l6-6 6 6'` and `down: 'M6 9l6 6 6-6'`). Their labels stay exactly `Move up` and `Move down` (tests find them by that name), and they stay disabled on the first and last item.
   - In this row, give `.icon-btn` a 1 px `--color-border` border so it reads as a button, and give a disabled one `opacity: 0.4` and `cursor: default`.
   - Remove stays a `Button variant="danger"` with the word "Remove", pushed to the right end (`margin-left: auto`), with padding `0 var(--space-3)` so it stays small. Its behavior doesn't change.
5. **Name field.** Give the Name `<label>` the existing `setting-row` class and put the word "Name" in its own span, so it sits on its own line above a full-width box, like Settings. Keep the input's `aria-label` `Routine name`. Leave `--space-3` of space under the "Back to routines" link (a class on the link or a `Stack` around both is fine).
6. **No sideways scroll.** Nothing on this screen may be wider than the screen. With the app's 16 px side padding and the item's 12 px padding, each of the three boxes is about 101 px wide on a 375 px screen and about 82 px on a 320 px screen, which is enough for `Rest (sec)` and a three-digit number. Don't use fixed pixel widths on the inputs.

In Part A, keep to this screen: don't restyle the Routines list or the exercise picker. Task 32 will later swap the Rest (sec) box for a rest-time picker in the same third column.

### Part B: RIR row fits the card

7. In the "Logging screen" section of `components.css`, make `.set-entry__chips` a grid of seven equal columns: `display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-1)`. Inside it, chips get `min-width: 0` and `width: 100%`, keep `justify-content: center` and keep `min-height: var(--tap)` (44 px tall). Each chip is then about 40 px wide on a 375 px screen and about 33 px on a 320 px screen. This replaces 2a's "shrink the gap, never the chips": the height stays 44 px, the width shares the row.
8. The same rule covers the RIR row in the set edit sheet, which uses the same `set-entry__chips` class. The Warm-up chip is not in that row and keeps its own size.
9. Don't change the card's padding, the chips' labels or their behavior.

### Part C: "Last time" says RIR

10. In `lastTimeText` in `ExerciseCard.tsx`, write each set's RIR as ` RIR n` instead of ` @n`, so the line reads `Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1`. A set with no RIR still shows only `175×10`. Update the comment above the function to the new example.
11. Change the expected text in `LastTime.test.tsx` (lines with `@2`, `@1`) and in `src/integration/logScreenDexie.test.tsx` (the one "Last time" line) to the new wording. These are the only test changes allowed to existing tests; name them in the pull request.

## Files to touch

`src/ui/styles/components.css`, `src/ui/Icon.tsx`, `src/app/components/RoutineItemRow.tsx`, `src/app/screens/RoutineEditScreen.tsx`, `src/app/screens/Routines.test.tsx`, `src/app/components/ExerciseCard.tsx` (only `lastTimeText` and its comment), `src/app/components/LastTime.test.tsx`, `src/integration/logScreenDexie.test.tsx` (only the "Last time" line), `src/app/components/SetEntry.test.tsx`. No new npm packages. Nothing in `src/core`, `src/storage` or `src/plugins` changes.

## Done when

- New tests in `Routines.test.tsx`, on a routine with three exercises:
  - each exercise's item shows the visible text `Sets`, `Reps` and `Rest (sec)`, and its three inputs have `inputmode="numeric"`;
  - the list has the class `routine-items` and each item the class `routine-item`;
  - the first item's `Move up` and the last item's `Move down` buttons are disabled, and `Remove` is still a button on every item.
- In `LastTime.test.tsx`: sets with RIR 2, RIR 1 and none read `Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1, 175×10`, and no "Last time" text contains `@`.
- In `SetEntry.test.tsx`: the RIR group (`Reps in reserve`) still has seven chips, `0` to `5` and `–`, all inside one element with the class `set-entry__chips`.
- All existing tests pass unchanged, apart from the "Last time" wording in step 11 (update any other test only if its query must change, and say which in the pull request; never weaken one).
- The new CSS uses only token variables for colors.
- `npm run check` and `npm run build` pass.
- If you can open the app in a browser, check the routine editor and an active workout's exercise card at 320 px and 375 px wide (device toolbar), and say in the pull request that nothing scrolls sideways and the `–` RIR chip sits inside the card. If you can't, say so and give the width math from steps 6 and 7.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Open the app from the home screen icon (pull down to refresh once if the old look shows). Open Routines, then "Push Day" (or any routine with three exercises, one with a long name such as Close-Grip Bench Press (Barbell)). Check, in dark mode and again in light mode (iPhone Settings, Display & Brightness):

1. Sets, Reps and Rest (sec) sit side by side inside the screen for every exercise, and the page doesn't move sideways when you swipe left.
2. Each exercise sits in its own box with no bullet dot in front.
3. Under the boxes, the up and down arrows and a small Remove button fit on one line; the up arrow on the first exercise and the down arrow on the last look greyed out.
4. Tapping a box brings up the number keypad and doesn't zoom in; change Sets on one exercise, go back to the routine list, open the routine again, and the new number is still there.
5. "Name" sits above the routine name box, with space under "Back to routines".
6. On the Log tab, start a workout and add an exercise you've done before. The RIR row, `0` to `5` and `–`, fits inside the exercise's box, with the `–` fully inside its right edge. Tap a logged set: the edit sheet's RIR row fits too.
7. The "Last time" line reads like `Last time (Nov 26): 185×8 RIR 2`, with no `@`.

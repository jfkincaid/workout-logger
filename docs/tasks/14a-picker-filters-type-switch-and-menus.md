# Fix 14a: Picker filters, a type switch and two menus

Follow-up after milestone 10 (Joel, 2026-12-28, "Write the spec"). He compared four layouts on a mockup page ("Exercise picker filter options", Claude artifact, Dec 28; not in the repository) and chose option D.
Depends on: 14, 37, 47 (each must show `done` in STATUS.md).

Changes how the exercise picker (Add exercise) and the Library screen filter exercises. No data, schema, plugin API or CSV change. No new npm packages.

## The problem

Today the picker shows 29 filter chips wrapped into one block: 9 equipment chips, a Cardio chip, then 19 muscle chips. Nothing shows where one group ends and the next begins, Cardio sits among the muscles though it is an exercise type, and two chips both read "Other". The chips are 32 px tall, under Apple's 44 point touch size. On Joel's iPhone the filters fill most of the sheet, so only a few exercises show before scrolling, and the exercise list shows stray bullet dots because its `<ul>` has no list style. The Library screen has the same chips.

## The design

The picker sheet, top to bottom:

1. **Title and search box**, as today.
2. **Type switch**: one row of three equal buttons, **All**, **Strength**, **Cardio** (a segmented control). One is always picked; All is the default. Strength shows exercises whose `type` is not `'cardio'` (no `type` counts as strength). Cardio shows `type === 'cardio'`.
3. **Two menu buttons** side by side, each half the width and at least 44 px tall:
   - Nothing set: the button reads **Equipment** or **Muscle** with a small ▾, in the plain style. Its accessible name is "Equipment: any" or "Muscle: any".
   - Set: the button reads the value (Machine, Chest) in the accent style (accent background, accent text, bold), and a separate **✕** button at least 44 × 44 px sits at its right end, styled to look like part of the same pill. The ✕ clears that filter; its accessible name is "Clear equipment" or "Clear muscle". The menu button's accessible name is "Equipment: Machine". The two Other values read **Other equipment** and **Other muscle** on the button.
   - Both menu buttons are hidden while the type switch is on **Cardio**. Picking Cardio clears any equipment or muscle filter, so switching back starts clean.
4. **Count line**: small grey text under the menus, "23 exercises" (or "1 exercise"), with `aria-live="polite"`. Hidden when nothing matches; the existing "No exercises match." message shows instead.
5. **The exercise list**: full-width rows at least 48 px tall with a thin line between them and no bullets. Recent exercises first, then the rest A to Z, as today.
6. **Create custom exercise** at the end of the list, as today.

**Pinned controls (picker only):** the title, search box, type switch, menus and count line stay at the top of the sheet while only the list scrolls under them, so a filter can be changed from anywhere in the list. The pinned area has the sheet's background and a thin line under it, so rows don't show through.

**The menu list:** tapping Equipment or Muscle opens a second sheet over the picker, titled **Equipment** or **Muscle**. It lists **Any equipment** (or **Any muscle**) first, then each value as a full-width row at least 44 px tall, in the order of `EQUIPMENT` or `MUSCLES`. Here Other reads plain **Other**, since the sheet's title says which. The current choice shows a ✓ and `aria-pressed="true"`. One tap picks and closes the sheet; **Cancel** at the bottom, or tapping the dimmed area, closes it with no change.

**Library screen:** the same type switch, menus and count line replace its chips, in the same place under the search box. The Library page scrolls as a whole, as today (no pinning). The Archived checkbox, Create custom exercise and the Custom and Built-in sections stay as they are.

**Colors and contrast:** only the existing theme tokens, so light and dark mode both work. A picked segment and a set menu are shown by more than color: the picked segment is bold and raised (surface background with a small shadow on a darker track), and a set menu shows its value and the ✕.

Why D: it keeps the exercise list, the thing Joel came to tap, on screen (about 12 rows instead of 2 or 3), and it treats cardio as the type it is in the data. The cost is 2 taps per filter instead of 1. If that bothers him at the gym, one-tap muscle buttons can come back as a small later fix, because the filtering itself sits in one shared function.

## Read first, and only these

- `src/app/components/ExercisePicker.tsx`, `src/app/components/ExercisePicker.test.tsx`
- `src/app/screens/LibraryScreen.tsx`, `src/app/screens/Library.test.tsx`
- `src/app/screens/ExerciseEditScreen.tsx`: its import line from `ExercisePicker` only
- `src/ui/Sheet.tsx`, `src/ui/Sheet.test.tsx`, `src/ui/index.ts`
- `src/ui/styles/components.css`: the `.chip`, `.overlay`, `.sheet` and `.more-list` rules (search for them)
- `src/ui/styles/tokens.css`
- `src/core/model/types.ts`: the `Exercise`, `Equipment` and `Muscle` types only
- `src/app/help/helpContent.ts`: the "Log a workout" section, and `README.md`: the "Log a workout" steps
- `e2e/helpers.ts`, `e2e/workout.e2e.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

1. **Shared filters** (new `src/app/components/ExerciseFilters.tsx`):
   - Move `EQUIPMENT`, `MUSCLES` and `label` here from `ExercisePicker.tsx`, and update the imports in `ExercisePicker.tsx`, `LibraryScreen.tsx` and `ExerciseEditScreen.tsx` (that import line only).
   - Export `type ExerciseType = 'all' | 'strength' | 'cardio'`, `interface Filters { type: ExerciseType; equipment: Equipment | null; muscle: Muscle | null }` and `EMPTY_FILTERS`.
   - Export `matchesFilters(exercise: Exercise, filters: Filters): boolean`.
   - Export the controlled component `ExerciseFilters({ value, onChange, count }: { value: Filters; onChange: (f: Filters) => void; count: number | null })`. It draws the type switch, the two menu buttons with their ✕ buttons, the two menu sheets (using `Sheet`) and the count line (`count` null or 0 hides it), exactly as The design says. Picking Cardio calls `onChange` with equipment and muscle set to null.
2. **`Sheet.tsx`**: add an optional `header?: ComponentChildren` prop. When given, the sheet draws its `<h2>` and `header` together inside `<div class="sheet__header">`, then the children. Without it, nothing changes. Add a test in `Sheet.test.tsx` that the header renders inside `.sheet__header` together with the title.
3. **`ExercisePicker.tsx`**: replace the chips and the three filter states with one `useState<Filters>(EMPTY_FILTERS)`, filter with `matchesSearch` and `matchesFilters`, pass the search box and `<ExerciseFilters>` to the sheet as `header`, and give the exercise list the class `picker-list` (keep `aria-label="Exercises"`). Closing the picker still resets the search and the filters.
4. **`LibraryScreen.tsx`**: the same swap, with `<ExerciseFilters>` in place of the two chip groups and no pinning.
5. **`components.css`** (tokens only, no new hard-coded colors):
   - `.sheet__header`: `position: sticky; top: calc(-1 * var(--space-4)); z-index: 1; background: var(--color-surface); margin-top: calc(-1 * var(--space-4)); padding-top: var(--space-4); padding-bottom: var(--space-2); border-bottom: 1px solid var(--color-border)`. Adjust the numbers if the header leaves a gap or jumps; keep it pinned flush with the sheet's top edge.
   - `.segmented` (the type switch): a grid of equal columns with a small gap and padding on a `var(--color-border)` track with the `--radius` corners; each button at least 40 px tall, transparent; the pressed one (`[aria-pressed='true']`) has `var(--color-surface)`, bold text and a small shadow.
   - `.filter-menus` (the row of two menu buttons), `.filter-menu` (plain, at least 44 px, `var(--color-surface)`, border `var(--color-border)`), `.filter-menu--set` (accent background and text, bold) and `.filter-menu__clear` (the ✕, at least 44 × 44 px, same colors as the set button, joined to it).
   - `.filter-count`: `var(--font-size-small)`, `var(--color-muted)`.
   - `.picker-list`: `list-style: none; margin: 0; padding: 0`; `li + li` gets a top border in `var(--color-border)`; its buttons are full width, left-aligned, at least 48 px tall, transparent, body font size, `var(--color-text)`.
   - Leave `.chip` alone: the RIR and warm-up chips still use it.
6. **Help and README**: in the "Log a workout" step about Add exercise, add one sentence: "Narrow the list with All, Strength or Cardio, and the Equipment and Muscle menus." Same words in both.

## Files to touch

`src/app/components/ExerciseFilters.tsx` (new) and `src/app/components/ExerciseFilters.test.tsx` (new), `src/app/components/ExercisePicker.tsx`, `src/app/components/ExercisePicker.test.tsx`, `src/app/screens/LibraryScreen.tsx`, `src/app/screens/Library.test.tsx`, `src/app/screens/ExerciseEditScreen.tsx` (import line only), `src/ui/Sheet.tsx`, `src/ui/Sheet.test.tsx`, `src/ui/styles/components.css`, `src/app/help/helpContent.ts`, `README.md`, `e2e/workout.e2e.ts`, your STATUS.md row. No new npm packages.

## Done when

- `ExerciseFilters.test.tsx`:
  - `matchesFilters`: All keeps everything; Strength keeps exercises with no `type` and with `type: 'strength'` and drops cardio; Cardio keeps only cardio; equipment and muscle each narrow; both together narrow to exercises matching both.
  - Component: Equipment opens a sheet titled Equipment listing Any equipment and the 9 values; tapping Barbell calls `onChange` with `equipment: 'barbell'` and closes the sheet; with equipment set, the button's name is "Equipment: Barbell" and Clear equipment sets it back to null; Cancel closes with no change; picking Cardio hides both menu buttons and clears both filters; the set Other values read "Other equipment" and "Other muscle"; the count line reads "1 exercise" and "23 exercises" and is absent for 0.
- `ExercisePicker.test.tsx`: the old Cardio chip tests become type switch tests with the same meaning (Cardio shows only cardio, Strength hides it); Strength plus Equipment Barbell shows only barbell exercises; the exercise list has the class `picker-list`; the search box and the type switch render inside `.sheet__header`; closing and reopening the picker shows All and no filters set.
- `Library.test.tsx`: the existing chip tests become type switch and menu tests with the same meaning (including Cardio clearing a muscle filter); the Archived toggle and sections still work.
- `e2e/workout.e2e.ts`: one new test at iPhone size: start an empty workout, tap Add exercise, tap Strength, open Equipment and pick Machine; the list shows only machine exercises; scroll the sheet to its bottom; the search box and the Equipment button are still in view; tap the last exercise and it is added to the workout.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout and tap **Add exercise**: under the search box are **All / Strength / Cardio** and two buttons, **Equipment** and **Muscle**, and the exercise list has no dots.
2. Tap **Cardio**: the two buttons go away and only cardio exercises show, with a line such as "12 exercises".
3. Tap **Strength**, then **Equipment**, then **Barbell**: the button reads Barbell in blue with an ✕, and only barbell lifts show. Tap **Muscle**, then **Chest**: only barbell chest lifts show.
4. Tap the ✕ on Barbell: all strength chest exercises show again.
5. Pick **Equipment**, **Machine**, then scroll to the bottom of the list: the search box, switch and buttons stay at the top the whole time.
6. Open **More**, **Library**: the same switch and buttons filter the list there.
7. Switch the phone to dark mode (or light) and check steps 1 and 3 again: everything is easy to read.

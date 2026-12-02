# Fix 29b: Routine lists, back link and workout header styling

Follow-up from the milestone 4 review (2026-12-02). Joel found these four on his iPhone while milestone 4 was being built and chose to fix them together after the review.
Depends on: nothing new (tasks 29, 30, 31 and fix 29a are done). Styling and small markup changes only: no behavior, no data, nothing in `src/core`, `src/storage` or `src/plugins`.

## The problem

1. **Routines tab list.** Each routine is a bulleted list item whose name is the browser's default link: purple (once visited), underlined, small tap area. It should look like the rest of the app: one box per routine, tappable across its width, with Start on the right.
2. **Log tab routine list.** On the Log tab with no workout running, the routines under "Start empty workout" each have a stray bullet dot and the list's left indent.
3. **Active workout top bar.** The Finish button is 44 px tall (`.btn`), but the workout name button and the `⋯` menu button beside it are unstyled browser buttons (small grey pills), so the row looks uneven. The header has no CSS of its own.
4. **"Back to routines".** In the routine editor (and on its "not found" screen) it is the browser's default purple underlined link.

Saved data is fine; this is only how the screens look.

## Read first, and only these

- `src/app/screens/RoutinesScreen.tsx`
- `src/app/screens/LogScreen.tsx` (only the start screen part, where `data.routines` is listed)
- `src/app/screens/RoutineEditScreen.tsx` (only the two "Back to routines" links)
- `src/app/components/WorkoutHeader.tsx`
- `src/app/screens/Routines.test.tsx`
- `src/app/screens/StartFromRoutine.test.tsx`
- `src/ui/IconButton.tsx`
- `src/ui/styles/tokens.css`
- `src/ui/styles/components.css` (copy from `.card`, `.btn`, `.icon-btn`, `.more-list__row` and the "Routine editor" section)

Open other files only if a check fails, and name them in the pull request.

## Build

Put new CSS in `src/ui/styles/components.css`, in a new "Routine lists" section and a new "Workout header" section at the end. Use only the token variables in `tokens.css` for colors, spacing, sizes and radius (no hex or rgb), so light and dark mode both work. No fixed pixel widths.

### 1. Routines tab list (`RoutinesScreen.tsx`)

1. Give the `<ul aria-label="Routines">` the class `routine-list`: `list-style: none`, no margin, no padding, a `--space-3` gap between items (flex column), and `--space-3` of space above it (under the "New routine" button).
2. Each `<li>` gets the class `routine-list__item`, styled like `.card`: surface background, 1 px `--color-border` border, `--radius` corners. Inside, one flex row, centered vertically, `--space-2` gap, padding `var(--space-2) var(--space-3)`.
3. The routine's link gets the class `routine-list__open`: `flex: 1`, `min-width: 0`, `min-height: var(--tap)`, a column (flex) centered vertically, `color: inherit`, `text-decoration: none`, and the same color when visited. Inside it, the routine name in a span (class `routine-list__name`, may wrap) and, under it, the count in a span (class `routine-list__meta`, `--font-size-small`, `--color-muted`), reading `1 exercise` or `3 exercises`. Keep the link's `href` as it is.
4. The Start button stays a `Button` (default variant) with the word "Start", on the right, not shrinking (`flex-shrink: 0`). Its behavior doesn't change. Don't put the button inside the link.

### 2. Log tab routine list (`LogScreen.tsx`)

5. On the start screen, give the `<ul aria-label="Routines">` the same `routine-list` class and each `<li>` the `routine-list__item` class, so they match the Routines tab. Replace the `Stack row` inside with the same flex row: the routine name in a span with class `routine-list__name` (it takes the free width, `flex: 1`, `min-width: 0`), then the Start button. No link here and no count. Keep the list's `aria-label` and the button's name (tests use both).

### 3. Workout header (`WorkoutHeader.tsx`)

6. Give the `<header>` the class `workout-header`: one flex row, `align-items: center`, `--space-2` gap, `--space-3` of space under it.
7. The rename button (aria-label "Rename workout") gets the class `workout-header__name`: no border, no background, no padding, `flex: 1`, `min-width: 0`, `min-height: var(--tap)`, left-aligned text, `font-weight: 600`, and long names cut with an ellipsis (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap`).
8. The elapsed time span gets the class `workout-header__time`: `--color-muted`, `font-variant-numeric: tabular-nums` (so it doesn't jiggle each second), `flex-shrink: 0`.
9. The Finish button stays a primary `Button`; give it `flex-shrink: 0`.
10. The `⋯` button becomes the UI kit's `IconButton` with the existing `more` icon and the label `Workout menu` (exactly; tests use it). Wrap it or style it through the header (for example `.workout-header .icon-btn`) with a 1 px `--color-border` border and surface background, so it reads as a 44 × 44 button the same height as Finish.
11. Result: every control in the row is 44 px tall (`--tap`) and lines up on one center line; nothing wraps or scrolls sideways at 320 px wide. Leave the `workout.header` slot where it is.

### 4. "Back to routines" (`RoutineEditScreen.tsx`)

12. Both "Back to routines" links (the normal one and the "not found" one) get the class `back-link` (keep the existing `routine-edit__back` class on the first one too): `display: inline-flex`, `align-items: center`, `min-height: var(--tap)`, `color: var(--color-accent)`, `text-decoration: none`, same color when visited, with a `‹` chevron before the words in a span with `aria-hidden="true"` and a `--space-1` gap. The link's accessible name stays exactly "Back to routines".

## Files to touch

`src/ui/styles/components.css`, `src/app/screens/RoutinesScreen.tsx`, `src/app/screens/LogScreen.tsx` (start screen list only), `src/app/screens/RoutineEditScreen.tsx` (back links only), `src/app/components/WorkoutHeader.tsx`, `src/app/screens/Routines.test.tsx`, `src/app/screens/StartFromRoutine.test.tsx`. No new npm packages.

## Done when

- New tests:
  - Routines tab: the list has the class `routine-list`, each item `routine-list__item`; each item has a link whose accessible name includes the routine's name and the count (`Pull Day`, `1 exercise`) and a separate `Start` button that is not inside the link.
  - Log tab start screen: the `Routines` list has the class `routine-list`, each item the class `routine-list__item`, and the Start button still starts the routine's workout.
  - Routine editor: a link named exactly `Back to routines` with the class `back-link`.
  - Workout header: the `header` has the class `workout-header`; it holds the `Rename workout`, `Finish` and `Workout menu` buttons.
- Existing tests pass. The only change allowed to an existing test is the query at `Routines.test.tsx` line 102 (`/Pull Day \(1 exercise\)/`), since the name and count become two spans: check both still show, and say so in the pull request. Never weaken a test.
- The new CSS uses only token variables for colors.
- `npm run check` and `npm run build` pass.
- If you can open the app in a browser, check the Routines tab, the Log tab start screen, the routine editor and an active workout at 320 px and 375 px wide in light and dark mode, and say in the pull request that nothing scrolls sideways and the header row lines up. If you can't, say so.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Open the app from the home screen icon (pull down to refresh once if the old look shows). Check in dark mode and again in light mode (iPhone Settings, Display & Brightness), and send a screenshot of each screen in both modes:

1. Routines tab: each routine sits in its own box, with no bullet and no purple or underlined text, the name on top and a small grey "3 exercises" under it, and Start on the right. Tapping the name opens the routine; tapping Start starts it.
2. Log tab, with no workout running: the routines under "Start empty workout" are boxes like on the Routines tab, with no bullet dot.
3. Start a workout: the top bar's workout name, time, Finish button and `⋯` button sit on one line and are the same height. A long name is cut with "…" rather than pushing Finish off the screen.
4. Open a routine: "‹ Back to routines" is blue, not purple and not underlined, and tapping it goes back to the list.

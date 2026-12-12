# Fix 18g: Yellow pause

Follow-up after version 0.9.0 (Joel, at the gym, 2026-12-12).
Depends on: 18b, 18c, 18d (each must show `done` in STATUS.md).

Styling only. No data, behavior, plugin API or schema change.

## The problem

Joel wants the pause to stand out. Today the "Paused 4:12" bar under the workout header and the "Pause workout" button in the header's ⋯ menu look like every other bar and button.

## The design

- **Paused bar** (`.workout-header__paused`, shown while paused): yellow background, dark text, no border. The `Paused 4:12` text and its clock use the dark text.
- **Resume** in that bar stays the blue primary button, so the one thing to tap is still clear against the yellow.
- **Pause workout** in the header ⋯ menu: the same yellow with dark text, through a new `warning` button variant. Discard stays red, Cancel stays plain.
- Yellow is the usual "caution, on hold" color (traffic lights, the iPhone's own yellow), and dark text on it reads well in both light and dark mode.

The colors are two new theme tokens, so nothing else hard-codes them:

| Token | Light | Dark |
|---|---|---|
| `--color-warning` | `#ffcc00` | `#ffd60a` |
| `--color-warning-text` | `#1f1a00` | `#1f1a00` |

Dark text on these yellows has a contrast ratio above 12:1, well past the 4.5:1 that WCAG asks for.

## Read first, and only these

- `src/ui/styles/tokens.css`
- `src/ui/styles/components.css`: the `.btn` rules at the top and the `.workout-header__paused` rule (search for it)
- `src/ui/Button.tsx`
- `src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

1. `tokens.css`: add `--color-warning` and `--color-warning-text` to `:root` and to the dark `@media` block, with the values above, next to the danger tokens.
2. `components.css`: add `.btn--warning` after `.btn--danger`, the same shape (`background: var(--color-warning)`, `color: var(--color-warning-text)`, `border-color: transparent`). In `.workout-header__paused`, change the background to `var(--color-warning)`, set `color: var(--color-warning-text)`, and make the border transparent. Leave the rest of the rule alone.
3. `Button.tsx`: add `'warning'` to the `variant` union. The class is already built from the variant name.
4. `WorkoutHeader.tsx`: give the Pause workout button `variant="warning"`. Nothing else changes.

## Files to touch

`src/ui/styles/tokens.css`, `src/ui/styles/components.css`, `src/ui/Button.tsx`, `src/app/components/WorkoutHeader.tsx`, `src/app/components/WorkoutHeader.test.tsx`, your STATUS.md row. No new npm packages.

## Done when

- `WorkoutHeader.test.tsx`: the Pause workout button in the menu has the class `btn--warning`; while paused, the `Paused` status row has the class `workout-header__paused` and its Resume button has `btn--primary`. The existing Pause and Resume tests pass unchanged.
- `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout, tap **⋯** in the header: **Pause workout** is yellow with dark text; Discard is still red.
2. Tap it: the **Paused** bar is yellow with dark text, its time counts up, and **Resume** is a blue button that's easy to see.
3. Switch the phone to dark mode (or light, whichever you didn't use) and check steps 1 and 2 again: the text is easy to read on the yellow.

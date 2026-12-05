# Fix 33c: Sheets over the whole screen

Milestone 9: iPhone polish and version 1.0
Depends on: 6, 33b (each must show `done` in STATUS.md). A follow-up fix, built right after 37d and before 37e.

Found on Joel's iPhone on 2026-12-05, while checking task 37d. Styling, markup and tests only: no data, settings or plugin API change.

## The problem

During a workout, the Workout menu (the "..." button in the workout header) opens its sheet in the wrong place:

- the workout header and the rest bar stay bright instead of dimmed;
- the dimmed area starts below the header;
- the tab bar is drawn over the bottom of the sheet, so the sheet's buttons can't be reached.

## The cause

`Sheet` (`src/ui/Sheet.tsx`) draws its `.overlay` right where the component that opens it sits in the page. The overlay is `position: fixed; inset: 0; z-index: 100`, which only works if nothing around it changes how it is layered.

- The Workout menu and the Rename sheet are rendered inside `<header class="workout-header">`. Fix 33b made that header `position: sticky; z-index: 10`. That makes the header its own layer, so the overlay's `z-index: 100` only counts inside the header.
- The header sits inside `.app-main`, the scrolling page area (`overflow-y: auto`). The tab bar `.app-nav` is outside it.
- On iPhone Safari, a fixed overlay inside a sticky layer inside a scrolling area ends up drawn with that area, not over the whole screen. That matches the screenshot. Desktop Chrome may still look right, so a desktop check won't catch it.

Every other sheet except confirms is also drawn inside `.app-main`: the exercise card menu, the exercise picker, the Edit set sheet, "Save changes to this routine?", the stale workout question, and New routine on the Routines tab. They don't sit in a sticky layer, but they share the same weak spot. Confirms (`confirm()`, through `ConfirmHost` in `App.tsx`) are already outside `.app-main`, which covers Discard workout, Remove exercise, History's swipe-to-delete, and the backup and library confirms.

The fix makes every sheet independent of where it is opened from.

## The design

- **Every `Sheet` renders at the top of the page.** Use `createPortal` from `preact/compat` to put the overlay straight into `document.body`, outside `.app-shell`. `preact/compat` is part of the `preact` package, so no new npm package; `src/ui` may import `preact` (section 3.3), and lint allows `preact/compat` there. A portal keeps Preact context, so sheets that use the core keep working.
- **The dimmed backdrop covers the whole screen**, above the workout header, the rest bar and the tab bar (`.overlay` keeps `position: fixed; inset: 0` and its `z-index`). Toasts may stay above sheets.
- **Safe area at the bottom.** Keep `.sheet`'s bottom padding of `var(--space-4)` plus `var(--safe-bottom)`, so the last button clears the home indicator once the tab bar no longer covers it. Keep `max-height: 85%` and `overflow-y: auto` so a tall sheet scrolls inside itself; add `overscroll-behavior: contain` to `.sheet`.
- **The page behind doesn't scroll while a sheet is open.** While at least one sheet is open, `Sheet` puts the class `sheet-open` on `document.documentElement`, and `html.sheet-open .app-main { overflow: hidden; }` stops the page scrolling. Count open sheets (a module-level counter, like `ConfirmDialog`'s module state), so closing one of two open sheets keeps the lock, and an unmount while open releases it.
- **Closing.** Tapping the dimmed area closes the sheet, as today; a tap inside the sheet doesn't. The two action menus, the Workout menu (`WorkoutHeader.tsx`) and the exercise card menu (`ExerciseCardMenu.tsx`), get a plain **Cancel** button as their last button, because on a tall menu the dimmed strip above it is small. Other sheets already have their own buttons; leave them.
- **Nothing else changes.** Same look, titles, buttons and behavior. `role="dialog"` and `aria-modal="true"` stay on `.sheet` (task 37e checks for `aria-modal="true"` anywhere in the document, which still works).

## Read first, and only these

- `src/ui/Sheet.tsx`
- `src/ui/ConfirmDialog.tsx` and `src/ui/ConfirmDialog.test.tsx` (the test style to follow)
- `src/ui/styles/components.css`, the `.overlay` and `.sheet` rules only (around lines 79 to 100)
- `src/ui/styles/base.css`, the `.app-shell` and `.app-main` rules only
- `src/app/components/WorkoutHeader.tsx`
- `src/app/components/ExerciseCardMenu.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

1. `Sheet.tsx`: when `open`, return `createPortal(overlay, document.body)`; when closed, return `null` as today. Add the `sheet-open` counter in a `useEffect` that runs while open and cleans up on close or unmount. Keep the backdrop click rule (`e.target === e.currentTarget`).
2. `components.css`: add `overscroll-behavior: contain` to `.sheet`. Check `.overlay` still has `position: fixed; inset: 0; z-index: 100`.
3. `base.css`: add `html.sheet-open .app-main { overflow: hidden; }` next to `.app-main`.
4. `WorkoutHeader.tsx`: a **Cancel** button under Discard workout that closes the menu. `ExerciseCardMenu.tsx`: a **Cancel** button under Remove that calls `onClose`.
5. If any existing test finds sheet content through the render `container` rather than `screen`, switch it to `screen` (portal content lives in `document.body`). A quick search found none; name any you change.

Don't move sheets out of the components that open them, and don't add a sheet host to `App.tsx`: the portal does the job in one place.

## Files to touch

`src/ui/Sheet.tsx`, `src/ui/styles/components.css`, `src/ui/styles/base.css`, `src/app/components/WorkoutHeader.tsx`, `src/app/components/ExerciseCardMenu.tsx`, new `src/ui/Sheet.test.tsx`, new `src/app/components/WorkoutHeader.test.tsx`, your STATUS.md row.

## Done when

- `src/ui/Sheet.test.tsx`:
  - **Rendered at the top:** an open sheet's `.overlay` is a direct child of `document.body`, and the render `container` doesn't contain the dialog. A closed sheet leaves nothing in `document.body`.
  - **Closing:** a click on the overlay calls `onClose` once; a click inside `.sheet` doesn't.
  - **Scroll lock:** `sheet-open` is on `document.documentElement` while a sheet is open and gone after it closes; with two sheets open, closing one keeps it; unmounting an open sheet removes it.
  - **Context:** a child inside the sheet reads a value from a Preact context provided above the `Sheet`.
- `src/app/components/WorkoutHeader.test.tsx`: tapping "Workout menu" opens a dialog named "Workout" that is not inside `.workout-header` (`closest('.workout-header')` is `null`); Cancel closes it; Discard workout still calls `onDiscard`.
- An exercise card menu test (add to an existing card test, or a new one): Cancel calls `onClose`.
- All existing tests pass unchanged, apart from any switched from `container` to `screen` as above.
- `npm run check` and `npm run build` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout, add an exercise and log a set, so the rest bar is showing.
2. Tap the "..." in the workout header. The whole screen dims, including the header, the rest bar and the tab bar. The Workout menu sits at the bottom above the home indicator, with Discard workout and Cancel both fully visible. Tap Cancel: it closes.
3. Tap the "..." on an exercise card. Every button down to Remove and Cancel can be reached (scroll inside the sheet if it's tall). While it's open, swiping on the dimmed area doesn't scroll the workout behind. Tap the dimmed area: it closes.
4. Tap a logged set (Edit set) and Add exercise (the picker): both cover the whole screen the same way.
5. Do steps 2 and 3 in light mode and in dark mode.

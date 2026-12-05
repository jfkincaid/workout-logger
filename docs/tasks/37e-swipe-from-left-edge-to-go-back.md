# Task 37e: Swipe from the left edge to go back

Milestone 9: iPhone polish and version 1.0
Depends on: 6, 34a, 37, 37b (each must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-05), not a fix. It is numbered 37e so it is built after tasks 37c and 37d and before task 38, without renumbering tasks 38 to 41.

## The problem

Every screen below a tab (a workout, an exercise, a routine, the Library) has a small "‹ Back" link at the top. On iPhone people expect to go back by swiping in from the left edge, and an installed web app doesn't get that for free. Today the only ways back are the link or a tab.

## The design

- On any screen that isn't a tab's own first screen, dragging a finger in from the left edge and to the right goes back. It does exactly what that screen's Back link does.
- It is built **once**, in the app shell, so it works the same on every screen, plugin screens included. Screens don't add their own gesture.
- It goes back **only when the finger lifts**, after a clear rightward swipe. A small or slanted drag does nothing. Nothing moves on screen while dragging.
- Every screen that has the gesture also has a visible Back link, because a gesture alone can't be seen. Two screens get a link they lack today (Settings and plugin screens opened from More).

Apple's convention, for reference: Apple's own iPhone apps go back a screen when you swipe in from the left edge, on every screen below the top level and never on a tab's first screen. Apple's version slides the screen with your finger; this one changes screen when you let go, which is simpler to build and test.

### Numbers (defaults, not research findings)

- **Edge zone:** the touch must start within **20 px** of the left edge of the screen.
- **Distance:** the finger must end at least **80 px** to the right of where it started. That is about a fifth of an iPhone's width, and longer than the History row's 60 px snap (task 34a) and the Calendar's 50 px month swipe (task 36), so it takes a deliberate stroke.
- **Direction:** the up-or-down movement must be at most half the rightward movement. Steeper than that counts as a scroll.

These are sensible defaults chosen for this app. No study was used to pick them. Keep them as named constants at the top of the file so a later task can tune them.

## What the draft got wrong, corrected here

A builder's draft (pasted by Joel, 2026-12-05) was the starting point. Checked against `main`:

- Back links don't all work the same. Workout detail and the exercise page go to the previous screen (or a fixed screen when the app was opened there). The routine editor always goes to Routines, and the Library always goes to More. The gesture follows each screen's own rule.
- Settings and plugin screens opened from More (Backup, History's per-exercise screen from task 37b) have no Back link today. This task adds one.
- There are not always five tabs: the bar holds Log, Routines, More and up to two plugin tabs (History and Calendar today). "Tab root" below means any screen whose path is one of the bar's tabs.
- The Calendar also has a sideways swipe (change month). It is a tab root, so the edge gesture never runs there.

## Read first, and only these

- `src/app/router.ts`, `src/app/nav.ts`, `src/app/App.tsx`, `src/app/App.test.tsx` (for the test setup)
- `src/app/screens/PluginScreen.tsx`
- `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/ExerciseEditScreen.tsx`: the `goBack` function and `BACK` link only
- `src/app/screens/RoutineEditScreen.tsx`, `src/app/screens/LibraryScreen.tsx`: the back links only
- `src/app/screens/SettingsScreen.tsx`: the heading only
- `src/plugins/history/WorkoutsView.tsx`: the pointer handling (`capture`, `onPointerDown`, `finish`), to copy its style. Don't change it.
- `src/plugins/history/history.test.tsx` lines 75 to 90: the `PointerEvent` stand-in for jsdom
- `src/ui/Sheet.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Where back goes (`src/app/back.ts`, new, plain TypeScript)

```ts
export interface BackTarget {
  /** Where to go when there's no earlier screen in this app session (or always, if `useHistory` is false). */
  fallback: string;
  /** True: go to the previous screen when `hasAppHistory()`; false: always go to `fallback`. */
  useHistory: boolean;
}

/** Null on a tab root: nothing to go back to. */
export function backTarget(route: Route, barTabs: readonly NavTab[]): BackTarget | null;

export function goBack(target: BackTarget): void; // history.back() or navigate(fallback)
```

| Route | Back target |
|---|---|
| `log`, `routines`, `more` | `null` |
| `workout` | previous screen, else `/log` (as today) |
| `exercise` | previous screen, else `/library` (as today) |
| `routine` | always `/routines` (as today) |
| `library` | always `/more` (as today) |
| `settings` | always `/more` |
| `plugin`, its path (with no `rest`) is one of `barTabs` | `null` |
| any other `plugin` screen | previous screen, else that plugin's tab in `barTabs` (a tab whose `id` starts with `<pluginId>:`), else `/more` |

`goBack`: when `useHistory` and `hasAppHistory()`, call `window.history.back()`; otherwise `navigate(fallback)`.

### 2. Back links use it

- `WorkoutDetailScreen.tsx`, `ExerciseEditScreen.tsx`: replace the local `goBack` with the shared one (same behavior). The exercise page's "go back after archive" uses it too.
- `RoutineEditScreen.tsx`, `LibraryScreen.tsx`: no behavior change; leave the links as plain `href`s.
- `SettingsScreen.tsx`: add a back link under the `Settings` heading, the same as the Library's: class `back-link`, `‹` then `More`, `href="#/more"`.
- `PluginScreen.tsx`: take a new prop `back: BackTarget | null` from `App.tsx`. When it isn't `null`, show a link above the plugin's own content: class `back-link`, `‹` then `Back`, `href` set to `#` + the fallback, and on click `preventDefault()` then `goBack(back)`. Plugins change nothing.

Keep every existing link's words and place. Plugin screens get theirs above the plugin's heading, while core screens have it under theirs; say so in the pull request.

### 3. The gesture (`src/app/useEdgeSwipeBack.ts`, new)

`useEdgeSwipeBack(ref, target)` attaches pointer listeners to the element in `ref` (the shell's `<main class="app-main">`, so the tab bar is outside it) and removes them on unmount.

- **Start** on `pointerdown` only when all hold: `target` isn't `null`; `e.isPrimary`; `e.clientX <= 20`; the event target is not inside `input`, `textarea`, `select`, `[contenteditable]` or `[role="dialog"]`; and nothing in the document has `aria-modal="true"` (a sheet or confirm dialog is open). Remember the start point and `window.location.hash`.
- **Decide** on `pointermove`: once the finger has moved 10 px in any direction, give up if it moved more up or down than right, or moved left. Otherwise it's a swipe: capture the pointer on `<main>` (wrapped in `try`, like History's `capture`).
- **Finish** on `pointerup`: go back with `goBack(target)` only when the rightward distance is at least 80 px, the up-or-down distance is at most half of it, and `window.location.hash` is still what it was at the start (so Safari's own back swipe, if it ran, isn't doubled). Release the capture.
- `pointercancel` ends the gesture with nothing done.
- Never call `preventDefault()` and never move anything on screen while dragging.

### 4. The shell (`App.tsx`)

Compute `backTarget(route, tabs)` with the bar's tabs already worked out there, call `useEdgeSwipeBack` with a ref on `<main>`, and pass the target to `PluginScreen`.

## Not in this task

- No sliding animation or edge indicator while dragging.
- No flick (speed) rule: only the distance counts.
- History's in-tab "Back" between the Exercises list and one exercise's sessions isn't a route change. It is part of the History tab root, so the edge swipe does nothing there.

## Files to touch

`src/app/back.ts` and `src/app/back.test.ts` (new), `src/app/useEdgeSwipeBack.ts` and `src/app/EdgeSwipeBack.test.tsx` (new), `src/app/App.tsx`, `src/app/screens/PluginScreen.tsx`, `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/ExerciseEditScreen.tsx`, `src/app/screens/SettingsScreen.tsx`, your STATUS.md row. `RoutineEditScreen.tsx` and `LibraryScreen.tsx` only if a check needs it. No new npm packages. No change to `src/core`, `src/plugin-api`, `src/plugins`, stored data or CSS (reuse `.back-link`).

## Done when

- `back.test.ts`: every row of the table above, including a plugin tab with a `rest` path (not a root), a plugin screen whose plugin has a bar tab, one whose plugin has no tab, and one whose plugin's tab is in overflow (falls back to `/more`). `goBack` calls `history.back` (spy) when `useHistory` and the app has history, and goes to the fallback when it has none (`resetAppHistory`) or `useHistory` is false.
- `EdgeSwipeBack.test.tsx`, rendering `App` as `App.test.tsx` does, with the jsdom `PointerEvent` stand-in:
  - **Goes back:** on a workout's detail with no app history, a swipe from x 5 to x 105 on the same line lands on `#/log`.
  - **Previous screen:** with app history, the same swipe calls `history.back` (spy).
  - **Too far in:** a swipe starting at x 40 does nothing.
  - **Too short:** x 5 to x 60 does nothing.
  - **Too slanted:** 100 right and 80 down does nothing; a mostly vertical drag from the edge does nothing.
  - **Tab roots:** on Log, Routines, More and the History tab, the swipe does nothing.
  - **Fields and sheets:** starting on a text field (the exercise page's name box) does nothing; with a sheet open (`aria-modal="true"` present) it does nothing.
  - **No double back:** if the hash changes between `pointerdown` and `pointerup`, nothing more happens.
  - **Cancel:** `pointercancel` after a long drag does nothing.
  - **Settings and plugin screens:** Settings shows "More" as a back link; a non-tab plugin screen shows "Back" and the swipe goes to the plugin's tab when the app has no history.
- History's existing tests, row swipe-to-delete included, pass unchanged.
- `npm run check` and `npm run build` pass.

## Open question for the reviewer

iOS Safari has its own edge swipe in a browser tab, but an app installed to the home screen usually doesn't. The hash check above stops a double back in Safari. Confirm on the phone, in the installed app, that one swipe goes back exactly one screen.

## iPhone check (after it goes live; copy it into the pull request)

Do these in the app opened from the home screen icon, in light and dark mode.

1. Open a past workout from History. Swipe in from the left edge to the right: you're back on History. Do the same from an exercise page (More, Library, an exercise) and a routine (Routines, a routine): you land on the Library and Routines.
2. On those screens, a short drag or one that starts away from the edge does nothing, and scrolling up and down still works.
3. On Log, Routines, History, Calendar and More, the swipe does nothing. On the Calendar, swiping across the month still changes it.
4. In History, swipe a workout left: the red Delete still shows.
5. Open More, Settings: a "‹ More" link is under the heading, and the edge swipe goes back to More. Open More, Backup & export: a "‹ Back" link is at the top.
6. Each swipe goes back one screen, never two.

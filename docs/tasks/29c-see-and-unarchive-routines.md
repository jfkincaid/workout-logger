# Fix 29c: See archived routines and bring them back

Follow-up after milestone 10 (Joel, 2026-12-28, "Write the plan"). Joel asked whether he can see archived routines and put them back into use. Today he can't: Archive routine hides a routine for good, as far as the screens go.
Depends on: 29, 29b, 18i (each must show `done` in STATUS.md).

Screens, tests and help only. The service already has what this needs: `core.routines.list({ includeArchived: true })` and `core.routines.unarchive(id)`, both tested in `routineService.test.ts`. No data change, no service change, no new event, no new npm packages. It mirrors how exercises already work (the Library's Archived box and the exercise page's Unarchive button).

## The design

**Routines tab:**

- Under **New routine**, a checkbox labelled **Show archived**, off each time the screen opens (not saved). It shows only when at least one routine is archived, so a person who never archives never sees it.
- Off: the list is as today (archived routines hidden).
- On: archived routines join the list, after the active ones, each group sorted by name. An archived routine's grey line reads **Archived · 3 exercises** (`1 exercise` for one), and its row has **no Open button**, so it can't start a workout. Tapping the row still opens the routine.
- When the box is off and every routine is archived, the screen reads "All your routines are archived." in place of "No routines yet."

**An archived routine's screen** (`RoutineEditScreen`):

- Under the Back to routines link, one line: **Archived. It isn't offered on Log or Routines until you unarchive it.**
- **Archive routine** (red) gives way to **Unarchive routine** (the plain button style). One tap, no confirm (it's easy to undo): the routine is active again, the screen stays open, the Archived line goes and the button reads Archive routine again.
- Everything else on the screen works as for an active routine (rename, exercises, targets, Duplicate). A duplicate is active, as today.

**Log screen:** unchanged. It already lists only active routines (`core.routines.list()`), so an archived routine is never offered there.

**Help and README**, "Routines" section. Add after the existing text, in both:

"To put away a routine you don't use, open it and tap Archive routine. To bring it back, turn on Show archived on the Routines tab, open the routine and tap Unarchive routine."

In README's Routines section, also change the stale "tap **Start** to begin a workout from it" to "tap **Open** to begin a workout from it", to match fix 18i (the Help text already says Open).

## Read first, and only these

- `src/app/screens/RoutinesScreen.tsx`
- `src/app/screens/RoutineEditScreen.tsx`
- `src/app/screens/Routines.test.tsx`
- `src/app/screens/StartFromRoutine.test.tsx` (how it sets up and mounts the Log screen)
- `src/app/screens/LibraryScreen.tsx`: the `showArchived` checkbox only, to copy its markup
- `src/core/services/routineService.ts`: the `RoutineService` interface only
- `src/app/help/helpContent.ts`: the `routines` section, and `README.md`: the "Routines" section

Open other files only if a check fails, and name them in the pull request.

## Build

1. **`RoutinesScreen.tsx`**:
   - Query `core.routines.list({ includeArchived: true })` (same events as today). Split into active and archived; each list keeps the service's name order.
   - `const [showArchived, setShowArchived] = useState(false)`. Draw the checkbox, same markup as the Library's (`<label><input type="checkbox" …/> Show archived</label>`), only when the archived list isn't empty.
   - Show the active rows, then the archived rows when the box is on. An archived row's meta reads `Archived · N exercises` and it has no Open button.
   - Empty text: "No routines yet." when there are no routines at all; "All your routines are archived." when there are some but none is shown.
2. **`RoutineEditScreen.tsx`**: when `routine.archived`, draw the Archived line (a plain `<p>`) under the back link, and in place of Archive routine a default **Unarchive routine** button that runs `core.routines.unarchive(routine.id)` through `run`, with no confirm and no navigation. The screen already refreshes on `routine.changed`.
3. **Help and README** as in The design.
4. No CSS change: the meta line and the checkbox use existing styles. If the checkbox sits too tight against the list at 320 px, a small margin in `src/ui/styles/components.css` with tokens only is fine; say so in the pull request.

## Files to touch

`src/app/screens/RoutinesScreen.tsx`, `src/app/screens/RoutineEditScreen.tsx`, `src/app/screens/Routines.test.tsx`, `src/app/screens/StartFromRoutine.test.tsx`, `src/app/help/helpContent.ts`, `README.md`, your STATUS.md row (and `components.css` only as step 4 allows). No new npm packages.

## Done when

- `Routines.test.tsx`, new tests:
  - With no archived routine, there is no Show archived box.
  - With Push Day active and Pull Day archived: only Push Day is listed and the box shows; ticking it lists Pull Day after Push Day with "Archived · 1 exercise" and no Open button for it (one Open button in all); unticking hides it again.
  - With every routine archived and the box off, the screen reads "All your routines are archived."
  - An archived routine's screen shows the Archived line and Unarchive routine, and no Archive routine; tapping Unarchive routine (no confirm) makes `core.routines.get(id)` return `archived: false`, the line goes and the button reads Archive routine.
- `StartFromRoutine.test.tsx`: an archived routine isn't listed on the Log screen; after `core.routines.unarchive`, it is, with its Open button.
- The existing archive test still passes unchanged. No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. With no archived routines, the Routines tab looks as before: no Show archived box.
2. Make a test routine, open it and tap **Archive routine**, then **Archive**. It leaves the list, and a **Show archived** box appears.
3. Tick **Show archived**: the routine is back at the end of the list, reading **Archived · N exercises**, with no Open button. Log doesn't list it.
4. Tap it: the screen says it's archived and shows **Unarchive routine**. Tap that: the line goes and the button reads Archive routine.
5. Go back: the routine is in the list with its Open button, the box is gone (if no others are archived), and Log lists it again.
6. Check steps 3 and 4 in dark mode (or light): easy to read, no sideways scroll.

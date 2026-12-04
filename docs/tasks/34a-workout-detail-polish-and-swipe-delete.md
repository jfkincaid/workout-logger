# Fix 34a: Workout detail polish and swipe to delete in History

Follow-up from the milestone 6 review (2026-12-04). Joel found parts 1 to 3 in his iPhone screenshots. He asked for part 4 the same evening (it's a pain to open a workout and scroll down to delete it).
Depends on: nothing new (tasks 34 and 35 are done, milestone 6 is tagged `m6`).

## The problem

1. **Back always goes to Log.** The Back link on `#/workout/:id` is hard-coded to `#/log`, so a workout opened from History returns to the Log tab instead of History. "Delete workout" also lands on Log.
2. **No space around Edit and Done.** The Edit (or Done) button sits right under the date line and touches the first exercise card.
3. **Empty exercise box.** In read mode, an exercise with no sets (for example one copied from a routine and never logged) shows as an empty card.
4. **Deleting from History is slow.** To delete a workout you open it, tap Edit, scroll to the bottom and tap Delete workout. Joel wants to swipe a workout left in History's Workouts list, as in iPhone Mail, and tap Delete. Edit, then Delete workout stays as it is. No long press: Safari already uses a long press on links for its own menu.

## Why part 4 needs a small plugin API addition

History is a plugin, and plugins may not write core records (`docs/plugin-api.md` section 5.5). So the History plugin can't delete a workout on its own. Add a privileged capability, `'deleteWorkout'`, built like `'backup'`: granted only to plugins the registry marks `builtIn`. It gives the plugin one method that *asks the core* to delete a workout. The core shows its own confirmation and does the deleting through the workout service, so a plugin can never delete without the user saying yes. This is an added optional field, not a breaking change: `PLUGIN_API_VERSION` stays 1 (section 5.4). `docs/plugin-api.md` already describes it (sections 5.1 and 5.5); the code must match it.

## Read first, and only these

- `docs/plugin-api.md`: sections 5.1 (the `Capability` type and the `workouts` field of `PluginContext`), 5.4 and 5.5
- `src/app/screens/WorkoutDetailScreen.tsx`
- `src/app/screens/WorkoutDetail.test.tsx`
- `src/app/router.ts`
- `src/plugin-api/index.ts` and `src/plugin-api/CHANGELOG.md`
- `src/plugin-host/context.ts`
- `src/plugin-host/host.test.ts` (only the capability tests, to copy their pattern)
- `src/main.tsx`
- `src/plugins/history/index.tsx`, `WorkoutsView.tsx`, `history.css`, `history.test.tsx`
- `src/ui/styles/tokens.css` and `src/ui/styles/components.css` (only the `.back-link` and `.card` rules)

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Back goes where you came from (`WorkoutDetailScreen.tsx`, `router.ts`)

1. In `router.ts`, add a small exported helper, `hasAppHistory(): boolean`, that is true once the app has moved from one route to another since it opened (count `hashchange` events after start-up; a reload starts again at false). Add a test for it.
2. On the workout screen, Back (in read mode, edit mode and the "not found" screen) calls `window.history.back()` when `hasAppHistory()` is true. Otherwise it goes to `#/log`, as now. Keep it a link with `href="#/log"` and handle the click, so it still works without the helper.
3. After "Delete workout" succeeds, leave the same way: back when there is app history, otherwise `#/log`. History refreshes on `workout.deleted`, so it shows the list without the deleted workout.
4. Keep the core free of plugin names: no mention of History in `src/app` or `src/core`.

### 2. Space around Edit and Done

Give the date line and the Edit or Done button the same vertical gap as between cards (`--space-3`), above and below the button. Use only token variables, no fixed pixels, and check light and dark mode.

### 3. "No sets logged"

In read mode, an exercise card with no sets shows one small grey line under its name, "No sets logged" (`--font-size-small`, `--color-muted`), and no empty list. Edit mode is unchanged.

### 4. Swipe to delete in History

**API (`src/plugin-api/index.ts`, `CHANGELOG.md`):**

```ts
export type Capability = 'backup' | 'deleteWorkout';

export interface WorkoutsApi {
  /**
   * Asks the core to delete a finished workout. The core shows its own "Delete this workout?"
   * confirmation; on yes it deletes the workout with its exercises and sets (emitting
   * `workout.deleted`) and resolves true. Resolves false on Cancel or if the delete fails.
   */
  requestDelete(workoutId: Id): Promise<boolean>;
}

// in PluginContext:
  /** Present only when the plugin declared and was granted the 'deleteWorkout' capability. */
  readonly workouts?: WorkoutsApi;
```

Add a dated CHANGELOG line: "Added the `deleteWorkout` capability and `ctx.workouts.requestDelete` (not breaking; API version stays 1)."

**Host (`context.ts`, `main.tsx`):**

1. `ContextDeps` gains an optional `deleteWorkout?: (workoutId: Id) => Promise<void>`. `main.tsx` passes `(id) => core.workouts.deleteWorkout(id)`.
2. When the plugin was granted `'deleteWorkout'` and the dep exists, the context gets `workouts.requestDelete`. It calls `deps.confirm` with title "Delete this workout?", message "The workout and all of its sets are deleted. This cannot be undone.", confirm label "Delete workout" and `danger: true`. On Cancel it resolves false and deletes nothing. On yes it calls `deps.deleteWorkout`, toasts "Workout deleted" and resolves true. If that throws, it toasts "Couldn't delete that workout", logs the error and resolves false.
3. A plugin that isn't built in and asks for `'deleteWorkout'` is "not allowed", exactly like `'backup'`.
4. Tests in `host.test.ts`: granted to a built-in plugin; absent without the capability; not allowed for a plugin that isn't built in; Cancel deletes nothing and returns false; yes deletes once and returns true; a failing delete returns false and toasts.

**History plugin (`index.tsx`, `WorkoutsView.tsx`, `history.css`):**

1. The manifest asks for `capabilities: ['deleteWorkout']` and its version becomes `1.1.0`.
2. When `ctx.workouts` is present, each row in the Workouts list can be swiped left. Use pointer events, and `touch-action: pan-y` on the row so vertical scrolling stays with the browser. A move that starts mostly vertical (more than 10 px up or down before 10 px sideways) is a scroll and is ignored. Dragging left moves the row with the finger. Released past about 60 px, it snaps open to show a red **Delete** button on the right (`--color-danger` background, `--color-danger-text` text, the full row height, at least `--tap` wide). Released short of that, it snaps closed.
3. Only one row is open at a time. Opening another row, swiping right, or tapping anywhere else closes it.
4. A drag never opens the workout: swallow the click that follows a drag. A plain tap on a closed row still opens the workout as now.
5. Tapping **Delete** calls `ctx.workouts.requestDelete(workout.id)`. The row closes either way. The list refreshes on `workout.deleted`, which `useRefresh` already handles.
6. The Delete button is out of the tab order and hidden from screen readers while the row is closed, and reachable when it's open.
7. When `ctx.workouts` is missing (capability not granted), rows behave exactly as now, with no swipe and no Delete button.
8. Tests in `history.test.tsx`: a left swipe past the threshold shows Delete; a short swipe doesn't; a mostly vertical move doesn't; Delete calls `requestDelete` with the right id; the click after a drag doesn't open the workout; opening a second row closes the first; without `ctx.workouts` there is no Delete button.

Use only token variables in CSS, so light and dark mode both work. No new npm packages.

## Files to touch

`src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`, `src/app/router.ts` (and its test), `src/ui/styles/components.css`, `src/plugin-api/index.ts`, `src/plugin-api/CHANGELOG.md`, `src/plugin-host/context.ts`, `src/plugin-host/host.test.ts`, `src/main.tsx`, `src/plugins/history/index.tsx`, `src/plugins/history/WorkoutsView.tsx`, `src/plugins/history/history.css`, `src/plugins/history/history.test.tsx`, and your STATUS.md row.

## Done when

- A workout opened from History goes back to History, both with Back and after Delete workout. One opened straight from a link or after a reload goes back to Log.
- The Edit and Done buttons have space above and below, and an exercise with no sets reads "No sets logged".
- In History, swiping a workout left and tapping Delete asks "Delete this workout?" and, on yes, removes it. Cancel keeps it.
- `PLUGIN_API_VERSION` is still 1, the CHANGELOG has the new line, and only built-in plugins can get `'deleteWorkout'`.
- The tests listed above pass, and `npm run check` and `npm run build` pass.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

1. Open a workout from History and tap Back: you land on History.
2. The Edit button has space above and below it, and an exercise with no sets reads "No sets logged".
3. In History, swipe one of your test workouts left: a red Delete button appears. Tap it, then Delete workout: the workout disappears. Swipe another left, tap Delete, then Cancel: it stays.
4. Scroll the History list up and down: it scrolls normally and opens no Delete buttons. Tap a workout: it opens.
5. Screenshots of a workout and of History with a Delete button showing, in light and dark mode.

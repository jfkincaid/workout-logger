# Task 33: Rest timer plugin

Milestone 5: Rest timer
Depends on: 23, 32 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, 5.2, 5.3
- `docs/ios-and-pwa.md`: section 7, the rest timer note
- `src/plugin-api/index.ts`
- `src/plugins/registry.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Plugin `rest-timer`. State `{ endsAt: number, durationSeconds: number, workoutId: string } | null` in plugin storage, so it survives reloads. On `set.logged` start a timer for `restSeconds` (setting "Start automatically after each set", default on; `restSeconds` 0 means no timer). Sticky bar in `workout.header`: remaining time computed from `endsAt - platform.now()` on each animation frame or 250 ms tick, buttons −15 s, +15 s, Skip. At zero while visible: `playChime()`, `haptic('success')`, bar flashes "Rest over". On `app.visible` after the end: show "Rest ended 0:42 ago" for 10 seconds. Clear on `workout.finished`, `workout.discarded`, `data.restored`. Settings: auto-start, chime on or off. Add a one-line note on the plugin's settings: "On iPhone, the alert only sounds while the app is open on screen."

## Files to touch

`src/plugins/rest-timer/*`, `src/plugins/registry.ts`, tests with fake timers.

## Done when

Tests cover start on set, adjust, skip, reload mid-rest (state restored, correct remaining), end while hidden.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Log a set, lock the phone for longer than the rest time, unlock and return: the bar shows how long ago rest ended; with the app open, the chime plays at zero.

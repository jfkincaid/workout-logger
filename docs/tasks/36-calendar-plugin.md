# Task 36: Calendar plugin

Milestone 7: Calendar
Depends on: 21, 23, 34 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, 5.2
- `docs/data-model.md`: section 4.3
- `src/plugin-api/index.ts`
- `src/plugins/registry.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Plugin `calendar` with nav tab "Calendar" (order 30). Month grid using `core.weekStartsOn`, today outlined, a dot on days with finished workouts (`workoutDays`), month arrows and swipe. Tap a day to list its workouts; tap one to open its detail. Below the grid: "N workouts this month".

## Files to touch

`src/plugins/calendar/*`, `src/plugins/registry.ts`, tests.

## Done when

Tests cover a month starting on Sunday and on Monday, leap February, days with two workouts, refresh on events.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

The grid fits the screen width without sideways scrolling.

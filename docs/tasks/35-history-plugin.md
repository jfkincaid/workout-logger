# Task 35: History plugin

Milestone 6: History and editing past workouts
Depends on: 21, 23, 34 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, 5.2
- `src/plugin-api/index.ts`
- `src/plugins/registry.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Plugin `history` with nav tab "History" (order 20). Screen "Workouts": newest first, grouped by month, each row date, name, duration, exercise count, working sets; tap opens `#/workout/:id` via `ctx.ui.linkTo`. Toggle to "Exercises": list of exercises with history; tap shows that exercise's past sessions (date and sets, warm-ups marked) newest first, paged 20 at a time. Refresh on `workout.finished`, `workout.edited`, `workout.deleted`, `data.restored`.

## Files to touch

`src/plugins/history/*`, `src/plugins/registry.ts`, tests.

## Done when

Tests with the fixture show grouping, paging and refresh on events.

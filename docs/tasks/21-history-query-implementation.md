# Task 21: History query implementation

Milestone 3: Plugin host and backup
Depends on: 19, 20 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, the History block
- `src/core/services/historyService.ts`
- `src/storage/repository.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

The rest of `historyService` implementing `HistoryQuery` from 5.1. Results are copies (`structuredClone`), frozen in development builds. `workoutDays` groups by `localDate`. `listWorkouts` excludes in-progress unless asked.

## Files to touch

`src/core/services/historyService.ts`, test.

## Done when

Tests with a made-up fixture of 20 workouts over 3 months cover every method, date-range edges, archived exercises still returned, and that mutating a result does not change stored data.

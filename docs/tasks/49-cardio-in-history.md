# Task 49: Cardio in History

Milestone 10, cardio. Design: `docs/data-model.md` section 4.6.
Depends on: 44, 46.

History plugin only: its summary cards and its Exercises view learn about cardio. Strength numbers don't change. No data, schema or CSV change. No new npm packages.

## Build

All in `src/plugins/history/`; read only through `ctx.history`, as today.

1. **`summary.ts`:** `Totals` gains `cardioSeconds` (sum of piece `seconds`) and `cardioMiles` (sum of piece distances in `mi`, rounded to 0.1; pieces with no distance add nothing). `totals()` fills them from `workoutExercise.pieces`. Hard sets, volume and working-set counts stay sets only, so cardio never changes them (add a test that says so). Add `cardioLabel(seconds, miles)`: `32 min · 2.1 mi`, or `32 min` with no distance; minutes rounded to whole minutes, `<1 min` below 30 seconds.
2. **Session summary card** (`SessionCard.tsx`, the `workoutDetail.summary` slot): when `cardioSeconds > 0`, add `cardioLabel` to the head line after the working sets (`52 min · 4 exercises · 12 working sets · Cardio 20 min · 1.1 mi`). A workout with no working sets leaves out `0 working sets`.
3. **Week card** (`WeekCard.tsx`): when this week or last week has cardio, one more muted line under the tiles: `Cardio: 95 min this week, 60 min last week`. No tile, no goal line: the weekly cardio chart against the 150-minute guideline belongs on the Data screen later (section 4.6).
4. **Exercises view** (`ExercisesView.tsx`): a cardio exercise (it now has history, through task 44's `lastPerformance`) opens a list of sessions from `ctx.history.piecesForExercise`, newest first, 20 at a time like sets: each session's date, its total (`cardioLabel`) and, with two or more pieces, `6 intervals`. Tapping a session opens the workout as today.
5. Refresh on `piece.logged`, `piece.edited` and `piece.deleted` as well as today's events.

## Read first, and only these

- `docs/data-model.md`: section 4.6
- `src/plugins/history/summary.ts`, `summary.test.ts`, `SessionCard.tsx`, `WeekCard.tsx`, `SummaryTiles.tsx`, `ExercisesView.tsx`, `useRefresh.ts`, `history.css`, `history.test.tsx`
- `src/plugin-api/index.ts` (the History section only)

Open other files only if a check fails, and name them in the pull request.

## Files to touch

The `src/plugins/history/` files above; your STATUS.md row. No new npm packages.

## Done when

- `summary.test.ts`: two pieces of 600 and 1200 seconds with 0.5 and no miles give `cardioSeconds` 1800 and `cardioMiles` 0.5; adding cardio to a workout leaves hard sets, volume and working sets unchanged; `cardioLabel` for 1800/2.1, 1800/0, 20/0.
- `history.test.tsx`: a session card with cardio shows the cardio part; a cardio-only workout shows no `0 working sets`; the week card's cardio line shows only when there is cardio; a cardio exercise in the Exercises view lists its sessions with totals and interval counts.
- `npm run lint` passes with no change to lint rules. No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Open a finished workout that has a treadmill walk: the summary line shows `Cardio` with its minutes and miles.
2. History: the week card shows the cardio line; Exercises lists Walk (Treadmill) and opens its sessions.
3. A lifting-only week shows no cardio line, and the hard sets and volume match what they showed before.

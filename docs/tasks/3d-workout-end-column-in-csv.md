# Fix 3d: Workout end time in the CSV

Follow-up after version 0.9.0 (Joel, 2026-12-11).
Depends on: nothing. CSV export only: no stored data, backup format, settings or plugin API change, and no migration.

Named 3d so it sorts first among the open follow-ups and is built before 18e, which planned this column along with its two effort columns. 18e now adds only those two, after this one.

## The problem

Joel wants to line up each workout with heart rate data from his watch. The sets CSV has `workout_start`, `time_zone`, each set's `completed_at` and `logged_at`, and `workout_paused_seconds`, but not when the workout ended. The app already saves that moment as the workout's `finishedAt`, so this is one more column.

## What to do

In `src/plugins/backup/csv.ts`:

- Add `'workout_end'` to `SETS_CSV_HEADER` as the new **last** column, right after `'workout_paused_seconds'`. Don't move any other column: spreadsheets and R or Python scripts read the columns by position.
- In each row, write `workout.finishedAt` there, just as `workout_start` writes `startedAt` (ISO UTC, unchanged). The export already skips workouts that aren't finished (the "skips workouts that are not finished" test), so every row has a value; a `null` would still write an empty field through `csvField`.

In the README's "Export to a spreadsheet (CSV)" section, add `workout_paused_seconds` (fix 18b left it out) and `workout_end` to the end of the column list, and one line under it: `` `workout_end` is when the workout was finished; `workout_paused_seconds` is the time it was paused, in whole seconds. `` The in-app Help (`src/app/help/helpContent.ts`) lists no columns, so leave it alone.

Section 6.5 of `docs/storage-and-backup.md` already lists `workout_end` in this place; don't edit it.

## Read first, and only these

- This file.
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`
- The "Export to a spreadsheet (CSV)" section of `README.md`

## Touch only

`src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `README.md` (that section only), and your STATUS.md row. No new npm packages.

## Done when

- `csv.test.ts`:
  - The header constant at the top of the file ends with `,workout_paused_seconds,workout_end`, and the "writes exactly the header" test still passes against it.
  - The last header column is `workout_end`, and `workout_paused_seconds` is the one before it (update the 18b test that expects `workout_paused_seconds` to be last; keep its 0 and 300 checks).
  - A made-up finished workout's rows end with its `finishedAt`, character for character (for example `2026-01-02T15:00:00.000Z`).
- No other test changes.
- `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. On More (or Backup & export), tap **Export sets (CSV)** and open the file in Numbers or Files.
2. The last column is `workout_end`, and for a workout you remember, it is a little after its last set's `completed_at`. Times are in UTC, like `workout_start`.

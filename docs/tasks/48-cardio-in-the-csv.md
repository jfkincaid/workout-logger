# Task 48: Cardio in the CSV

Milestone 10, cardio. Design: `docs/storage-and-backup.md` section 6.5 (already updated for this task; don't edit it).
Depends on: 44.

CSV export only: no stored data, backup, settings or plugin API change. No new npm packages.

## The problem

Joel lines up his CSV with heart rate data from his watch and reads it in R. Cardio pieces aren't sets, so today's export leaves them out.

## What to do

In `src/plugins/backup/csv.ts`:

1. Add eight columns to the **end** of `SETS_CSV_HEADER`, after `exercise_note`, in this order: `exercise_type`, `piece_seconds`, `distance`, `distance_unit`, `speed`, `incline`, `level`, `piece_effort`. Don't move any other column: scripts read columns by position.
2. Strength set rows are unchanged, plus `exercise_type` = `strength` and the other seven empty.
3. Each cardio piece of a finished workout gets one row, written where that exercise's set rows would be (same workout and exercise order; pieces by `order`):
   - the workout and exercise columns (`date` to `exercise_order`, `completed_at`, `logged_at`, `workout_id`, `exercise_id`, `workout_paused_seconds`, `workout_end`, `session_effort`, `session_effort_at`, `exercise_note`) filled exactly as for a set;
   - `set_order` = the piece's `order`; `set_id` = the piece's `id`; `completed_at` = its `completedAt`, `logged_at` = its `createdAt`;
   - `set_kind`, `weight`, `weight_unit`, `weight_means`, `sides`, `reps`, `rir` empty;
   - `exercise_type` = `cardio`; `piece_seconds` = `seconds`; `distance`, `distance_unit` (`mi`), `speed`, `incline`, `level`, `piece_effort` from the piece, empty when null (`distance_unit` is always written).

Because cardio rows have an empty `set_kind`, a script that keeps `set_kind == "working"` keeps exactly what it kept before.

In the README's "Export to a spreadsheet (CSV)" section, add the eight columns to the end of the column list and one line: `` Cardio rows have `exercise_type` `cardio`, one row per piece (a steady block is one piece), with the weight, reps and RIR columns empty. `piece_seconds` is its time, `speed` is mph and `incline` is percent. A piece covers about the `piece_seconds` before its `completed_at` when it was logged live. ``

## Read first, and only these

- This file, and `docs/storage-and-backup.md` section 6.5
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`
- The "Export to a spreadsheet (CSV)" section of `README.md`

## Touch only

`src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `README.md` (that section only), and your STATUS.md row. No new npm packages.

## Done when

- `csv.test.ts`: the header ends with `,exercise_note,exercise_type,piece_seconds,distance,distance_unit,speed,incline,level,piece_effort` and the "writes exactly the header" test passes against it; a strength row ends with `,strength,,,,,,,`; a made-up workout with a strength exercise then a cardio exercise of two pieces gives the strength rows, then two cardio rows in piece order with the values above and the empty columns empty; a piece with only `seconds` writes empty `distance`, `speed`, `incline`, `level`, `piece_effort` and `mi`; an in-progress workout's pieces are left out; quoting still works for an exercise note with a comma.
- No other test changes except header expectations that now have eight more columns.
- `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. After a workout with Walk (Treadmill), tap **Export sets (CSV)** and open the file in Numbers.
2. The last eight columns are `exercise_type` to `piece_effort`; the treadmill row says `cardio` with its seconds, miles, speed and incline; your lifting rows say `strength` and their columns line up as before.

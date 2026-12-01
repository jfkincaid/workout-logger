# Task 26: CSV export

Milestone 3: Plugin host and backup
Depends on: 25 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/storage-and-backup.md`: section 6.5
- `src/plugin-api/index.ts`
- `src/plugins/backup/index.ts`
- `src/plugins/backup/BackupScreen.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Export format `sets-csv` per 6.5 in the backup plugin, using only `ctx.history` (it already returns each set's `createdAt` and each workout's `timeZone`, for the `logged_at` and `time_zone` columns); a "Export sets (CSV)" button on the backup screen. A small CSV writer with RFC 4180 quoting.

## Files to touch

`src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `src/plugins/backup/index.ts`, `src/plugins/backup/BackupScreen.tsx`.

## Done when

Tests check the header (exactly as 6.5, including `time_zone` and `logged_at`), quoting of commas, quotes and newlines in names and notes, empty RIR, row order, `time_zone` from the workout, and that an edited set (where `completedAt` differs from `createdAt`) shows its original time in `logged_at`.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Export the CSV, open it in Files or Numbers, columns line up. `logged_at` and `time_zone` are filled on every row.

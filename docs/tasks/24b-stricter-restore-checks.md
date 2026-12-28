# Fix 24b: Stricter checks on restore

Follow-up from the security review (Joel, 2026-12-28, "Write the plan"). Restore already checks a backup's structure, number ranges and references, and drops unknown fields. It doesn't check that dates, day strings and time zones are real, that text has a sensible length, that ids are unique, or how big the file is. A crafted backup can therefore restore cleanly and then make screens throw (a made-up time zone throws `RangeError` in `formatTimeOfDay`). This fix refuses such files before anything changes.
Depends on: nothing.

Checks only: no schema version change, no migration, no new fixture version. Every file the app itself writes must still restore. No new npm packages.

## Read first, and only these

- `src/core/backup/format.ts`
- `src/core/backup/restore.ts`
- `src/core/backup/backupService.ts`: `readText` only
- `src/core/backup/backup.test.ts`
- `src/core/model/validation.ts`: the `NAME_*` constants only
- `src/core/backup/__fixtures__/makeFixture.ts`

Don't open `src/core/data/exercises.json`. Open other files only if a check fails, and name them in the pull request.

## Build

1. **Text helpers in `format.ts`** (zod refinements, kept next to the schemas):
   - `isoDateTime`: a string up to 40 characters that starts like `2026-12-28T` (`/^\d{4}-\d{2}-\d{2}T/`) and for which `Date.parse` is finite. Use it for every timestamp field: `createdAt`, `updatedAt`, `startedAt`, `finishedAt` (when not null), `completedAt`, `endedAt` (when not null), `exportedAt`, `sessionEffortAt`, `timerStartedAt`, a piece's `startedAt`.
   - `localDate`: `/^\d{4}-\d{2}-\d{2}$/` and `Date.parse(value + 'T12:00:00Z')` is finite. Use it for `localDate`.
   - `timeZone`: a string up to 64 characters for which `new Intl.DateTimeFormat('en-US', { timeZone: value })` doesn't throw. Use it for `timeZone`.
   - `id`: 1 to 100 characters. Use it for every id and id reference (`id`, `exerciseId`, `workoutId`, `workoutExerciseId`, `routineItemId` when not null, `routineId` when not null).
   - `name`: up to 200 characters (the app saves 80 at most; the margin keeps older files safe). Use it for exercise, routine and workout names, and `builtinKey`.
   - `notes`: up to 20,000 characters. Use it for every `notes` field.
   - `appVersion`: up to 40 characters.
   - Setting and plugin data keys: up to 200 characters.
2. **Unique ids in `referenceProblem` (`restore.ts`)**: return `'duplicate'` when two records in the same table share an `id` (exercises, routines, workouts, workout exercises, sets), when two items in one routine share an `id`, or when two pieces in one workout exercise do. The existing "damaged" message covers it.
3. **File size in `backupService.ts`**: before `file.text()`, refuse a file over 50 MB (`50 * 1024 * 1024` bytes, a named constant) with `RestoreError("This file is too big to be a backup from this app. Nothing was changed.")`. A real backup of several years is a few MB.
4. **Undo copy**: `applyUndo` already runs the same schema and `referenceProblem`, so it gets these checks too. Don't change it.

## Files to touch

`src/core/backup/format.ts`, `src/core/backup/restore.ts`, `src/core/backup/backupService.ts`, `src/core/backup/backup.test.ts`, your STATUS.md row.

## Done when

New tests in `backup.test.ts`, each showing nothing changed and no event fired:

- A workout with `timeZone: 'Not/AZone'` is refused.
- A workout with `localDate: '2026-13-45'` or `'x'` is refused; one with `startedAt: 'yesterday'` is refused; a set with `completedAt: ''` is refused.
- An exercise name of 201 characters is refused; one of 80 restores. A note of 20,001 characters is refused; one of 20,000 restores.
- Two sets with the same `id`, and two pieces with the same `id` in one workout exercise, are refused.
- A file whose `size` is over 50 MB is refused before it is read (a fake `File`-like object with a large `size` and a `text()` that fails the test if called).

And:

- Every frozen fixture (`backup-v1.json` to `backup-v6.json`) and the round-trip fixture still restore, unchanged.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. **More**, then **Backup & export**, then **Back up now (JSON)**. Save the file to Files.
2. Under **Restore from backup**, tap **Choose a backup file** and pick that file. The preview shows the same counts as **Now in the app**.
3. Tap **Cancel**. Nothing changes. (You don't need to restore it; the preview runs every new check.)

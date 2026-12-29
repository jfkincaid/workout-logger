# Fix 43b: Boxing rounds, data, seed and CSV (schema version 8)

Milestone 10 follow-up (Joel, 2026-12-29: the boxing cards show Miles; "Settings switch, off at first"). Design and research: `docs/data-model.md` section 4.6, "Rounds card".
Depends on: 43a, 50, 18h (each must show `done` in STATUS.md).

Marks the four boxing built-ins as round-based, so fix 43c can give them a rounds card. Data shape, seed, backup, CSV and plugin API only. No screen change, no new npm packages.

## Build

### 1. Type (`src/core/model/types.ts`)

Next to `CardioSetting`:

```ts
/** How a cardio exercise's pieces are shown: 'rounds' = each piece is a round (boxing). */
export type CardioStyle = 'rounds';
```

`Exercise` gains, after `cardioSettings`:

```ts
  cardioStyle?: CardioStyle; // cardio only; absent = time and distance, as before
```

Leave it out when absent (never `undefined`), so a round trip stays deep-equal.

### 2. Schema version 8 (follow `docs/storage-and-backup.md` section 6.4 in full, as fix 18h did)

1. **Fixture first.** Before changing `types.ts`, write the current made-up fixture out as `src/core/backup/__fixtures__/backup-v7.json` (a full `BackupFile` at `schemaVersion: 7`, 2-space indent; a throwaway script using `makeFixture.ts` is fine, don't commit it). Frozen from now on.
2. `DATA_SCHEMA_VERSION = 8` in `schema.ts`. In `db.ts`, `this.version(8).stores({...})` repeating version 7's stores exactly, no `.upgrade()`, with a one-line comment: absent `cardioStyle` means time and distance, so every existing exercise is unchanged.
3. `migrateBackup_v7_to_v8` in `migrate.ts`: returns the file with `schemaVersion: 8` and nothing else changed; add it to `backupMigrations`.
4. `format.ts`: `exerciseSchema` gains `cardioStyle: z.literal('rounds').optional()`.
5. `restore.ts`, `referenceProblem`: also return `'cardio'` when an exercise that isn't `type: 'cardio'` has `cardioStyle` (next to the existing `cardioSettings` check).
6. `makeFixture.ts`: add one made-up cardio exercise with `cardioStyle: 'rounds'` and no `cardioSettings`, and one finished workout exercise using it with two pieces of `seconds: 180` (one with `effort: 7`, one with every optional field `null`).
7. `backup-v1.json` to `backup-v7.json` and their tests keep passing; each restores at version 8 with no `cardioStyle` added. Say in the pull request that the schema changed.

### 3. The built-in list (`src/core/data/exercises.json`, `src/core/data/seed.ts`)

- Don't open `exercises.json` (it's blocked). With a short throwaway Node script, set `"cardioStyle": "rounds"` on the four entries with keys `boxing-heavy-bag`, `boxing-pads`, `boxing-sparring` and `shadowboxing`, and write it back with the same 2-space indent and final newline. Change nothing else; don't commit the script.
- `BuiltinExercise` gains `cardioStyle?: CardioStyle`.
- `seedExercises`: bring `cardioStyle` in line exactly as `type` and `cardioSettings` are (compare it, delete it, set it when the list has it) for built-ins already stored, and set it on new ones. Update the doc comment's list of fields.

### 4. CSV (`src/plugins/backup/csv.ts`)

Add one column, `cardio_style`, at the **end** of `SETS_CSV_HEADER`, after `piece_started_at`. It is `rounds` on every row of an exercise whose `cardioStyle` is `rounds`, and empty on every other row (strength and other cardio). Don't move any other column.

README, `### CSV export` section: add `cardio_style` to the end of the column list, and this line under the `piece_started_at` line, word for word:

`` - `cardio_style` is `rounds` on boxing rows: each row is one round, and the round number is `set_order` + 1. ``

### 5. Plugin API

`src/plugin-api/index.ts` re-exports `CardioStyle` next to `CardioSetting`. Add a dated line to `src/plugin-api/CHANGELOG.md`: `Exercise` gains optional `cardioStyle` and `CardioStyle` is exported (not breaking; `PLUGIN_API_VERSION` stays 1).

## Read first, and only these

- `docs/data-model.md` section 4.6 (from "Rounds card" to the end of that list); `docs/storage-and-backup.md` sections 6.4 and 6.5
- `src/core/model/types.ts`, `src/core/model/schema.ts`
- `src/storage/dexie/db.ts`
- `src/core/backup/format.ts`, `migrate.ts`, `restore.ts`, `backup.test.ts`, `__fixtures__/makeFixture.ts`
- `src/integration/backupDexie.test.ts`
- `src/core/data/seed.ts`, `seed.test.ts`, `exercises.test.ts`
- `src/plugins/backup/csv.ts`, `csv.test.ts`, and the `### CSV export` section of `README.md`
- `src/plugin-api/index.ts` (the re-export lines at the top), `src/plugin-api/CHANGELOG.md`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

`src/core/model/types.ts`, `schema.ts`; `src/storage/dexie/db.ts`; `src/core/backup/format.ts`, `migrate.ts`, `restore.ts`, `backup.test.ts`, `__fixtures__/makeFixture.ts`, `__fixtures__/backup-v7.json` (new); `src/integration/backupDexie.test.ts`; `src/core/data/exercises.json`, `seed.ts`, `seed.test.ts`, `exercises.test.ts`; `src/plugins/backup/csv.ts`, `csv.test.ts`; `README.md` (CSV section only); `src/plugin-api/index.ts`, `CHANGELOG.md`; your STATUS.md row. No Help change: nothing on screen changes. No new npm packages.

## Done when

- `backup.test.ts`: the frozen v7 fixture migrates to 8 unchanged but for `schemaVersion` and restores; the fixture with a rounds exercise round-trips deep-equal; a file with `cardioStyle` on a strength exercise, or `cardioStyle: 'laps'`, is refused and changes nothing; a version 9 file is refused.
- `backupDexie.test.ts`: the fixture backs up, restores over a seeded Dexie database and backs up again deep-equal; a database created at version 7 opens at version 8 with its rows unchanged.
- `exercises.test.ts`: exactly four entries have `cardioStyle`, all `rounds`, all cardio, and they are the four boxing keys; the list still has the same number of entries and the existing checks pass.
- `seed.test.ts`: a fresh database gets the four with `cardioStyle: 'rounds'`; a database seeded before this fix gains `cardioStyle` on those four and changes nothing else (not archived state, not names); running seed twice writes nothing the second time.
- `csv.test.ts`: the header ends with `,piece_effort,piece_started_at,cardio_style`; a rounds exercise's rows end with `,rounds`; strength rows and other cardio rows end with an empty last column; the "writes exactly the header" test passes against the new header.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Open the app: your workouts, routines and history are all still there, and the boxing cards look as they did (the new card comes with fix 43c).
2. More, then Backup & export: make a backup, then restore it. The preview counts match, and everything is still there afterward.
3. Export sets (CSV) and open it in Numbers: the last column is `cardio_style`, filled with `rounds` on any boxing rows and empty elsewhere.

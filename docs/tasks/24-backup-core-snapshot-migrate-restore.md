# Task 24: Backup core: snapshot, migrate, restore

Milestone 3: Plugin host and backup
Depends on: 8, 10, 22 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/storage-and-backup.md` (all of it)
- `docs/plugin-api.md`: section 5.1, Backup block
- `src/storage/repository.ts`
- `src/core/model/types.ts`
- `src/core/model/schema.ts`
- `src/plugin-host/context.ts`
- `src/core/services/settingsService.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`format.ts` (types and zod schema), `snapshot.ts`, `migrate.ts` (migration chain, empty for v1, with the framework and test harness), `restore.ts` (steps 1 to 8 in 6.3, `RestoreError` with plain messages), `BackupApi` implementation wired into the host for plugins granted `backup`. A made-up fixture generator `__fixtures__/makeFixture.ts` (exercises including archived and custom ones, two routines, 10 workouts, warm-up and working sets, one kg set, plugin data for two plugin ids).

## Files to touch

`src/core/backup/*.ts`, `src/core/backup/__fixtures__/*`, `src/plugin-host/context.ts`, tests.

## Done when

Round trip test from 6.3 passes; tests cover bad JSON, wrong format, newer version refused, broken references refused with nothing changed, the preview counts, undo restore, `lastBackupAt` set on export.

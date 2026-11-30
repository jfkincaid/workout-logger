# Task 25: Backup plugin: JSON export and restore screen

Milestone 3: Plugin host and backup
Depends on: 23, 24 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, 5.2
- `docs/storage-and-backup.md`: section 6.3
- `src/plugin-api/index.ts`
- `src/plugins/registry.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Plugin `backup` (`required: true`, capability `backup`): a "Backup & export" screen (listed on More) with "Back up now (JSON)" using `platform.shareOrDownload`, "Restore from backup" (file input `accept=".json,application/json"`, preview, confirm "Replace all my data", reload), "Undo last restore" when available, and last backup date. Registers export format `backup-json`. Add it to the registry.

## Files to touch

`src/plugins/backup/index.ts`, `src/plugins/backup/BackupScreen.tsx`, `src/plugins/registry.ts`, tests.

## Done when

Component test runs the restore flow with a fixture file and a mocked confirm.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Log a small workout; Back up now; choose Save to Files; then Restore from that file; confirm; the workout is still there and the count matches.

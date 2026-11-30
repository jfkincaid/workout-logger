# Task 27: Backup nudge and persistent storage

Milestone 3: Plugin host and backup
Depends on: 25 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/storage-and-backup.md`: section 6.2
- `docs/ios-and-pwa.md`: section 7
- `src/plugin-api/index.ts`
- `src/plugins/backup/index.ts`
- `src/core/services/workoutService.ts`
- `src/platform/platform.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`home.banner` slot in the backup plugin: shows "You haven't backed up yet" once at least one workout is finished and no backup exists, or "Last backup was N days ago" when over `core.backupNudgeDays`; buttons "Back up now" and "Later" (Later hides it for 24 hours, stored in plugin storage). After the first finished workout, call `requestPersistentStorage()` once (core, in `workoutService.finishWorkout` follow-up through platform). Settings section from the backup plugin shows storage status ("Protected from automatic clearing" or "May be cleared by iOS; back up regularly").

## Files to touch

`src/plugins/backup/BackupNudge.tsx`, `src/plugins/backup/StorageStatus.tsx`, `src/plugins/backup/index.ts`, `src/core/services/workoutService.ts` (persist request hook), tests.

## Done when

Tests with a fake clock cover no backup, 3 days, 8 days, Later.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

After finishing a workout with no backup, the banner shows on the Log screen; after backing up, it goes away.

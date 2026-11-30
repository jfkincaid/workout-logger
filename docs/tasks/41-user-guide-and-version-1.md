# Task 41: User guide and version 1.0.0

Milestone 9: iPhone polish and version 1.0
Depends on: all earlier tasks (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/ios-and-pwa.md`: section 7
- `docs/storage-and-backup.md`: section 6.3, 6.5
- `README.md`
- `package.json`
- `src/app/screens/SettingsScreen.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

README user guide: install on iPhone, log a workout, routines, rest timer limits, backup and restore (and why backups matter on iOS), CSV columns, how to update the app (reload when the toast shows). Set `package.json` version to `1.0.0` and show the version at the bottom of Settings.

## Files to touch

`README.md`, `package.json`, `src/app/screens/SettingsScreen.tsx`.

## Done when

The milestone 9 review passes. The final gate (`/final-gate`) tags `v1.0.0` when it passes.

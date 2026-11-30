# Task 39: Keep screen on during workouts

Milestone 9: iPhone polish and version 1.0
Depends on: 11, 18 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/ios-and-pwa.md`: section 7
- `src/platform/platform.ts`
- `src/app/screens/LogScreen.tsx`
- `src/core/services/settingsService.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

When `core.keepScreenOn` is on and a workout is in progress and visible, request a wake lock; release on finish, discard or hide; re-request on `app.visible`.

## Files to touch

`src/app/hooks/useKeepAwake.ts`, `src/app/screens/LogScreen.tsx`, test.

## Done when

Test with a mocked wake lock covers request and release.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

With the setting on, the screen stays on during a workout for 2 minutes (if iOS doesn't honor it, note that in the pull request; it fails quietly).

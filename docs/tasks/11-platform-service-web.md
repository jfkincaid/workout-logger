# Task 11: Platform service (web)

Milestone 1: Core data layer
Depends on: 7 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, the PluginPlatform block only
- `docs/ios-and-pwa.md`: section 7
- `src/core/model/time.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`Platform` interface (superset of `PluginPlatform` in 5.1, plus `requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'>`, `isPersisted()`, `isStandalone()`, `setKeepAwake(on)`, `onVisibilityChange(cb)`). Web implementation: Web Audio chime (short beep, unlocked on first user tap), haptic no-op, `navigator.share({ files })` when `canShare` allows it, else an `<a download>` fallback, `navigator.storage.persist()`, `display-mode: standalone` media query or `navigator.standalone`, Wake Lock with silent fallback.

## Files to touch

`src/platform/platform.ts`, `src/platform/web/webPlatform.ts`, test (with mocked browser APIs).

## Done when

Tests cover the share-vs-download choice, unsupported APIs returning quietly, and `isStandalone`.

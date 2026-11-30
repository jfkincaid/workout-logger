# Task 10: Settings service

Milestone 1: Core data layer
Depends on: 8 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.3
- `src/storage/repository.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`settingsService` with typed getters and setters for the core keys in 4.3 (defaults when unset), plus generic `getRaw/setRaw` for plugin keys, and `onChange` listeners.

## Files to touch

`src/core/services/settingsService.ts`, test.

## Done when

Tests show defaults, round trip of each key, and change notifications.

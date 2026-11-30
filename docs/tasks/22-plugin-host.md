# Task 22: Plugin host

Milestone 3: Plugin host and backup
Depends on: 10, 11, 20, 21 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md` (all of it)
- `src/plugin-api/index.ts`
- `src/core/index.ts`
- `src/core/services/settingsService.ts`
- `src/core/events/eventBus.ts`
- `src/platform/platform.ts`
- `src/main.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`host.ts` and `context.ts` per section 5.3: manifest validation, disabled list, version check, capability check, data migrations with `pluginMeta`, activate with error isolation and disposer cleanup, scoped `PluginStore` and `SettingsApi` (keys prefixed `plugin.<id>.`), events wrapper (subscribe only, errors logged), `log`. Plugin status list for Settings (`active`, `disabled`, `needs update`, `not allowed`, `failed`, `broken`). The `backup` capability gets a `BackupApi` from task 24; until then pass `undefined` and leave a typed TODO. Register an empty registry for now (the file exists with an empty array).

## Files to touch

`src/plugin-host/host.ts`, `src/plugin-host/context.ts`, `src/plugin-host/extensionPoints.ts`, `src/plugins/registry.ts`, `src/main.tsx`, tests with dummy plugins in `src/plugin-host/__fixtures__/`.

## Done when

Tests cover each status, migration steps running in order once, a failing migration leaving data unchanged, a throwing `activate` not breaking the next plugin, storage isolation between two plugins.

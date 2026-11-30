# Task 20: Plugin API types

Milestone 3: Plugin host and backup
Depends on: 9, 13 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md` (all of it)
- `src/core/model/types.ts`
- `src/core/events/types.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`src/plugin-api/index.ts` exactly as section 5.1 (types only plus `PLUGIN_API_VERSION`), re-exporting the model and event types as `export type`. `CHANGELOG.md` with the first entry. A type-level test file that compiles a tiny sample plugin.

## Files to touch

`src/plugin-api/index.ts`, `src/plugin-api/CHANGELOG.md`, `src/plugin-api/samplePlugin.test.ts`.

## Done when

`npm run typecheck` passes; lint confirms `src/plugin-api` imports only types.

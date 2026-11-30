# Task 2: Lint rules for import boundaries

Milestone 0: Scaffolding, CI and deploy
Depends on: 1 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/architecture.md`: section 3.3
- `docs/plugin-api.md`: section 5.5
- `package.json`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`eslint.config.js` with `typescript-eslint` recommended rules plus `no-restricted-imports` zones from section 3.3 and the network ban from 5.5 (`no-restricted-globals` for `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` in `src/plugins/**` and `src/core/**`).

## Files to touch

`eslint.config.js`, `package.json` (dev deps).

## Done when

`npm run lint` passes on the repo; the pull request description shows that a throwaway file `src/plugins/x/bad.ts` importing `../../core/model/types` made lint fail (file not committed).

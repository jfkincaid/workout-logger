# Task 3: CI workflow

Milestone 0: Scaffolding, CI and deploy
Depends on: 1, 2 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/architecture.md`: section 2
- `package.json`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`.github/workflows/ci.yml` running on `pull_request` and on `push` to any branch: Node LTS, `npm ci`, `npm run check`, `npm run build`. Cache npm.

## Files to touch

`.github/workflows/ci.yml`.

## Done when

The workflow runs green on this task's pull request.

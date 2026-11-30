# Task 4: Deploy to GitHub Pages

Milestone 0: Scaffolding, CI and deploy
Depends on: 3 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/ios-and-pwa.md`: section 7
- `vite.config.ts`
- `README.md`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`.github/workflows/deploy.yml` on `push` to `main` (and manual `workflow_dispatch`): build, `actions/upload-pages-artifact` with `dist`, `actions/deploy-pages`. Permissions `pages: write`, `id-token: write`. Concurrency group `pages`.

## Owner step (Joel does this, not you)

Repository Settings, Pages, Source: "GitHub Actions".

## Files to touch

`.github/workflows/deploy.yml`, `README.md` (live link line).

## Done when

After merge, `https://<owner>.github.io/workout-logger/` shows "Workout Logger".

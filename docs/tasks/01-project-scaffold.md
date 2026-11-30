# Task 1: Project scaffold

Milestone 0: Scaffolding, CI and deploy
Depends on: nothing (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/architecture.md`: section 2, 3.2, 9

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Vite + Preact + TypeScript (strict) project with the folder layout in 3.2 (empty folders get a `README.md` one-liner). `package.json` scripts: `dev`, `build`, `preview`, `test`, `lint`, `typecheck`, `format`, and `check` (= typecheck + lint + test). Vite `base: '/workout-logger/'`. Vitest with jsdom. Prettier config. `.gitignore` (node_modules, dist, coverage, `.claude/settings.local.json`, and the data patterns in 9.6; do not ignore `.claude/settings.json` or `.claude/commands/`). Keep the files already in the repo (CLAUDE.md, PLAN.md, REVIEW.md, STATUS.md, docs/, .claude/) as they are. A placeholder `App.tsx` that says "Workout Logger". One sample test. MIT `LICENSE` (copyright holder: the repository owner's name as written on the GitHub profile; leave a `TODO` if unknown). Short `README.md` saying what the app is and pointing to PLAN.md.

## Files to touch

`package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `.prettierrc`, `.gitignore`, `index.html`, `src/main.tsx`, `src/app/App.tsx`, `src/app/App.test.tsx`, folder READMEs, `LICENSE`, `README.md`.

## Done when

`npm ci && npm run check && npm run build` pass; `dist/index.html` references assets under `/workout-logger/`.

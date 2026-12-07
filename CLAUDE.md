# Workout Logger

An iPhone lifting logger built as an offline Progressive Web App: Preact + TypeScript + Vite, data in IndexedDB through Dexie, a small core plus compiled-in plugins, hosted on GitHub Pages. The owner (Joel) is new to git and coding: explain any git step in plain words and do it for the owner.

## Read as little as possible (it costs the owner money)

- Builders read only: this file, the `STATUS.md` table, their one task file in `docs/tasks/`, and the files that task file lists. Nothing else unless a check fails, and then name the extra files in the pull request.
- Don't read `PLAN.md` whole, `REVIEW.md`, `docs/MANUAL.md` or `docs/HISTORY.md` unless you are running a review command.
- Never read `node_modules/`, `dist/`, `coverage/`, `package-lock.json` or `src/core/data/exercises.json` (blocked in `.claude/settings.json`). Run its test instead of reading the exercise list.
- Section numbers are shared across docs: 2, 3, 9 in `docs/architecture.md`; 4 in `docs/data-model.md`; 5 in `docs/plugin-api.md`; 6 in `docs/storage-and-backup.md`; 7, 8 in `docs/ios-and-pwa.md`; 10 in `docs/logging-screen.md`. Open only the section's file.

## Rules for build sessions

1. One task per session. Start fresh (new session or `/clear`). `/next-task` picks the task; or the owner names one.
2. Pick the lowest-numbered `todo` row (follow-up fixes first) whose dependencies are all `done`. Don't start a milestone until the previous one is tagged in STATUS.md (`m0`, `m1`, ...).
3. `git pull` on `main`. If `gh pr list` shows an open `Task NN` pull request, stop and tell the owner to merge or close it first. Then branch `task-NN-short-name`.
4. Touch only the files your task lists, plus your STATUS.md row. Never edit `PLAN.md`, `REVIEW.md`, `docs/` or `.claude/`.
5. Respect the import boundaries (section 3.3): plugins see only `src/plugin-api` and `src/ui`; the core never imports plugins; only `src/storage/dexie` imports Dexie. Lint enforces this; never silence it.
6. TypeScript strict, no `any`, no skipped or deleted tests. Changing stored data shapes needs the migration steps in section 6.4.
7. Before opening the pull request: `npm run check` and `npm run build` must pass. CI also runs the browser tests (`npm run e2e`, WebKit at iPhone size). Run them locally if your task changes a screen (`npm run e2e:install` once first).
8. Never commit real workout data, backups, CSV exports or personal details. Test data is made up.
9. Set your row to `done`, commit with a plain message, push, and open a pull request titled `Task NN: <title>`. Its description: what you built, how you checked it, anything left undone, and the task's iPhone check steps. Then put the PR number in your row and push once more. The row reads `done` on `main` only after the owner merges.
10. No new npm packages beyond the list in section 2 without a reason in the pull request.
11. If the plan seems wrong, finish what you can, explain in the pull request, and leave the plan alone.

## Guiding principles

Joel's words: "Research based features should be a guiding principle of the project" and "clean and simple is another guiding principle", mostly for the UI. Details in `PLAN.md`, Guiding principles. Raise a conflict in the pull request; don't decide it yourself.

## Reviews

`/review-milestone N` and `/final-gate` (run on the Fable model) follow `REVIEW.md`. Reviewers change docs and STATUS.md only, never app code; fixes become follow-up rows.

## For Joel

How-to steps and a git cheat sheet are in `docs/MANUAL.md`.

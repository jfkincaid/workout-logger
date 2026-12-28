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
3. `git pull` on `main`. If the open pull requests (command below) include a `Task NN` one, stop and tell the owner to merge or close it first. Then branch `task-NN-short-name`.
4. Touch only the files your task lists, plus your STATUS.md row (and Help and the README user guide when "Help text" below says so). Never edit `PLAN.md`, `REVIEW.md`, `docs/` or `.claude/`.
5. Respect the import boundaries (section 3.3): plugins see only `src/plugin-api` and `src/ui`; the core never imports plugins; only `src/storage/dexie` imports Dexie. Lint enforces this; never silence it.
6. TypeScript strict, no `any`, no skipped or deleted tests. Changing stored data shapes needs the migration steps in section 6.4.
7. Before opening the pull request: `npm run check` and `npm run build` must pass. CI also runs the browser tests (`npm run e2e`, WebKit at iPhone size). On your own computer, run them if your task changes a screen (`npm run e2e:install` once first); in a cloud session, see below.
8. Never commit real workout data, backups, CSV exports or personal details. Test data is made up.
9. Set your row to `done`, commit with a plain message, push, and open a pull request titled `Task NN: <title>` (command below). Its description: what you built, how you checked it, anything left undone, and the task's iPhone check steps. Then put the PR number in your row and push once more. The row reads `done` on `main` only after the owner merges.
10. No new npm packages beyond the list in section 2 without a reason in the pull request.
11. If the plan seems wrong, finish what you can, explain in the pull request, and leave the plan alone.

### GitHub commands and cloud sessions

Claude Code cloud sessions (the desktop app's Code tab, Claude Code on the web) block GitHub's GraphQL, so `gh pr list`, `gh pr create` and `gh pr checks` fail there with HTTP 403. Use only these REST commands; they work on your own computer too.

- Open pull requests: `gh api 'repos/jfkincaid/workout-logger/pulls?state=open' --jq '.[] | "#\(.number) \(.title)"'`
- Open a pull request (push the branch first; write the description to a file outside the repo): `gh api repos/jfkincaid/workout-logger/pulls -f title='Task NN: <title>' -f head=<branch> -f base=main -F body=@/tmp/pr-body.md --jq '.number, .html_url'`
- CI on a commit: `gh api repos/jfkincaid/workout-logger/commits/<sha>/check-runs --jq '.check_runs[] | [.id, .name, .status, .conclusion] | @tsv'`. A failed job's log: `gh api repos/jfkincaid/workout-logger/actions/jobs/<id>/logs`.
- Re-run failed jobs: find the run with `gh api 'repos/jfkincaid/workout-logger/actions/runs?head_sha=<sha>' --jq '.workflow_runs[] | [.id, .event, .status, .conclusion] | @tsv'`, then `gh api -X POST repos/jfkincaid/workout-logger/actions/runs/<run_id>/rerun-failed-jobs`. GitHub refuses it while any job in that run is still running.

WebKit can't be installed in a cloud session, so `npm run e2e` can't run there. Leave it to CI's "Browser tests" job, say so in the pull request, and report the task ready only once that job has passed. Where a task file says `npm run e2e` must pass, that CI job is the check.

## Help text

Help (`src/app/help/helpContent.ts`) and the README "User guide" say the same things in the same words. Any task that adds, moves, renames or removes a control updates both in that same pull request; planners list those two files and give the new lines in the task file. If a task changes a control and its file forgot Help, update Help anyway and say so in the pull request. How to write it:

- One heading per thing someone wants to do ("Archive a routine").
- Short numbered steps, each starting with the tab or screen (**Routines** tab, **More**, then **Library**).
- Each control in **bold**, spelled exactly as on screen.
- Say where a control is when it isn't obvious ("top right, next to the clock"), and "scroll to the bottom" when you must scroll.
- Facts that aren't steps go in a short list after the steps. No filler.

## Guiding principles

Joel's words: "Research based features should be a guiding principle of the project" and "clean and simple is another guiding principle", mostly for the UI. Details in `PLAN.md`, Guiding principles. Raise a conflict in the pull request; don't decide it yourself.

## Reviews

`/review-milestone N`, `/final-gate` (run on the Fable model) and `/security-check` (after each milestone review) follow `REVIEW.md`. Reviewers change docs and STATUS.md only, never app code; fixes become follow-up rows. Everyone, reviewers included, changes `main` only through a pull request: never `git push` to `main`.

## For Joel

How-to steps and a git cheat sheet are in `docs/MANUAL.md`.

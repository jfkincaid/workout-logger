# Workout Logger: Plan Overview

A lifting logger for iPhone. It runs as a Progressive Web App (PWA) from GitHub Pages, keeps all data on the phone, and is built as a small core plus plugins. Preact and TypeScript, IndexedDB through Dexie, offline after the first load.

This file is the short overview. The detail lives in separate files so each session opens only what it needs.

## Map of the docs

| File | What's in it | Who reads it |
|---|---|---|
| `CLAUDE.md` | Rules for every Claude session (read automatically) | Every session |
| `STATUS.md` | Task status table, milestone tags, review log | Builders (their row), reviewers |
| `docs/tasks/NN-*.md` | One build task each: what to read, build, touch, and how to know it's done | The builder doing that task |
| `docs/milestones.md` | Milestone goals and task index | Reviewers, the owner |
| `docs/architecture.md` | Stack (2), layers, folder layout, import boundaries (3), code conventions (9) | When a task points to it |
| `docs/data-model.md` | Data types, settings, exercise library rules, database schema (4) | When a task points to it |
| `docs/plugin-api.md` | Plugin types, registry, lifecycle, versioning, limits (5) | When a task points to it |
| `docs/storage-and-backup.md` | Repository, saving rules, backup format, restore, migrations, CSV (6) | When a task points to it |
| `docs/ios-and-pwa.md` | PWA and iOS facts (7), native app path (8) | When a task points to it |
| `docs/logging-screen.md` | How the logging screen behaves (10) | When a task points to it |
| `REVIEW.md` | What milestone reviews and the final gate check | Reviewers only |
| `docs/MANUAL.md` | Plain-English how-to for the owner | The owner (not builders) |
| `docs/HISTORY.md` | Dated decisions and review results | The owner and reviewers (not builders) |
| `.claude/commands/` | `/next-task`, `/review-milestone`, `/final-gate` | Run by the owner |

Section numbers are shared across the docs, so "section 4.2" always means `docs/data-model.md` 4.2.

## How the work runs

1. A build session runs `/next-task`. It picks the lowest-numbered `todo` task in STATUS.md whose dependencies are `done`, reads only that task file and the files it lists, builds it on a branch, runs the checks, marks its row, and opens a pull request.
2. The owner merges the pull request on GitHub. The site redeploys on its own.
3. When every task in a milestone is `done`, the owner runs `/review-milestone N`. It reads only the changes since the last milestone tag, runs the checks, and writes its verdict to STATUS.md and docs/HISTORY.md. A pass tags the commit `mN`. Fixes it asks for become follow-up tasks in STATUS.md.
4. After milestone 9, the owner switches Claude Code to the Fable model and runs `/final-gate`. A pass tags `v1.0.0`.
5. One task at a time. A new milestone starts only after the previous milestone's review has passed.

## Running it from the Claude desktop app or VS Code

Everything the work needs is in this repository, so it does not depend on any one chat. Any Claude Code session that opens the folder reads CLAUDE.md and can carry on from STATUS.md.

1. One-time setup on the computer: install Git, Node.js (LTS), and the GitHub command line tool `gh`, then run `gh auth login` and follow its prompts.
2. Copy the repository to the computer once: `gh repo clone <your-github-username>/workout-logger` (this makes a `workout-logger` folder). This copy is called a clone.
3. Open that folder either in the Claude desktop app (Code tab, choose the folder) or in VS Code with the Claude Code extension (File, Open Folder).
4. Before each session, get the latest changes: ask Claude "pull the latest from main", or run `git pull`.
5. Start a fresh session for each task (or type `/clear`), then type `/next-task`.
6. For reviews, type `/review-milestone 3` (for example). For the final gate, type `/model`, pick Fable, then `/final-gate`.

docs/MANUAL.md walks through each of these in more detail.

## Guiding principles

Joel's two principles for every feature and UI decision, in his words (Dec 5, 2026):

1. "Research based features should be a guiding principle of the project." Check the training research before adding a training feature, and say plainly when the evidence is thin or missing (in help text too).
2. "Clean and simple is another guiding principle." Mostly about the interface: few settings, defaults that change nothing until someone opts in, nothing extra to tap while logging.

## Goals and non-goals

### Goals for version 1

- Log lifting workouts fast on an iPhone, one hand, between sets.
- Free logging is the main mode: start a workout, add exercises as you go.
- Saved named routines (for example "Push Day"). While running one, add, remove or swap exercises. At the end, if the exercise list changed, ask "Save changes to this routine?" The routine changes only on yes.
- Each set records weight, reps, RIR (reps in reserve), warm-up or working, its order and timestamps.
- Every set is saved the moment it is logged. A killed or closed app loses nothing, and the in-progress workout reopens where it was.
- Last time's numbers show next to each exercise while logging.
- Built-in library of machine, cable, free weight and bodyweight exercises, plus custom exercises. Each exercise knows whether its weight means each side (one dumbbell) and whether reps count per side, so later totals are right, with nothing extra to tap while logging.
- Rest timer.
- Workout history, a calendar view, and editing of past workouts.
- Export as CSV and JSON. A JSON backup restores everything. Restore replaces all data after a clear confirmation.
- A "last backup was N days ago" nudge, and a request for persistent storage.
- A plugin system. Timer, history, calendar and backup are themselves plugins on the same hooks later add-ons will use. Later chart plugins can read history.
- Pounds in the interface. The data model can hold kilograms.
- Works offline after the first load.
- A clear path to a native iPhone app later (section 8).

### Non-goals for version 1

- No AI coach, suggestions or auto-progression.
- No accounts, cloud sync, servers or social features. No network calls except loading the app itself.
- No analytics, telemetry, ads or third-party scripts.
- No kilogram setting in the interface (the data allows it; the UI comes later).
- No progress charts (later, as plugins).
- No cardio, nutrition or body weight tracking (possible later plugins). Cardio was added after version 0.9.0 as milestone 10 (Joel, 2026-12-27); nutrition and body weight are still out.
- No plugins loaded from the internet. Plugins are compiled into the app.
- No Apple Health integration (needs the native app).
- No assisted-machine negative weights, supersets or drop-set grouping in version 1.

## Milestones

0. Scaffolding, CI and deploy (tasks 1 to 6)
1. Core data layer (7 to 13)
2. First logging screen (14 to 19)
3. Plugin host and backup (20 to 27)
4. Routines (28 to 31)
5. Rest timer (32, 33)
6. History and editing past workouts (34, 35)
7. Calendar (36)
8. Exercise library and custom exercises (36a, 37)
9. iPhone polish and version 1.0 (37c, 37d, fix 33c, 37e, 37f, 37g, 38 to 41)
10. Cardio: time-based exercises, blocks, intervals and a timer (42 to 51)

Details and the task index: docs/milestones.md.

## Changing this plan

Only the planner or a milestone review changes PLAN.md, the docs, REVIEW.md or task files. Each change gets a dated entry in docs/HISTORY.md. Builders who think the plan is wrong say so in their pull request and leave the plan alone.

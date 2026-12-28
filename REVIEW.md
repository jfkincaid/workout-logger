# Review guide

What `/review-milestone N` and `/final-gate` check, and how they record it. Reviewers never change app code. They write findings, add follow-up tasks, update the owner's docs and tag passing milestones.

## 1. Keep the review cheap

- Read the changes, not the codebase. Start with `git diff --stat <previous tag>..main`, then open changed files in the risk order of section 4. For milestone 0 there is no previous tag; use the repository's first commit (`git rev-list --max-parents=0 HEAD`).
- Read only the "Done when" and "iPhone check" parts of this milestone's task files.
- Don't read `node_modules/`, `dist/`, `coverage/`, `package-lock.json` or the exercise list. Don't read `docs/HISTORY.md` except to add the new entry at the top.
- Let tools do the wide checks (lint, tests, `git grep`) instead of reading files to look for problems.
- Stop reading a file once you know whether it passes.
- Screenshots cost a lot of context. Take them only of the screens this milestone changed (section 3, item 13).

## 2. Verdicts

- **PASS**: everything in sections 3 and 5 holds. Tag the milestone.
- **PASS WITH FOLLOW-UPS**: small issues that don't risk data, boundaries or the build. Add follow-up rows, then tag.
- **CHANGES NEEDED**: anything that risks data loss, breaks a plugin boundary, fails a check, skips a test, or misses a "Done when". Add follow-up rows. Don't tag. The milestone is reviewed again after the fixes merge.

## 3. General checklist (every milestone)

1. **Checks pass:** `npm ci`, `npm run check` and `npm run build` succeed on `main`. CI is green on the last merge.
2. **Tasks match the plan:** every task in the milestone is `done` in STATUS.md, each "Done when" is met, and the files changed match the task's list (or the pull request explains why not).
3. **Plugin boundaries:** lint passes with the boundary rules unchanged (`git diff <tag>..main -- eslint.config.js` shows no loosening). `git grep -n "from 'dexie'"` finds nothing outside `src/storage/dexie/`. `git grep -nE "from '\.\./\.\./(core|storage|app|plugin-host)" src/plugins` finds nothing. Plugins don't write core records.
4. **Core untouched by plugins:** core code has no plugin-specific names or special cases (`git grep -nE "rest-timer|calendar|history|backup" src/core src/app` returns only the expected core backup module and core routes). The app still starts with every plugin disabled.
5. **Types and tests:** no `any`, no `@ts-ignore` without a reason, no `.skip` or `.only` (`git grep -nE "\.skip\(|\.only\(|: any\b|as any" src`). New logic has tests that would fail if it broke.
6. **Data safety:** every logged set is written at once; multi-record changes use a transaction; events fire after the write; destructive actions confirm and name what is lost.
7. **Migrations:** if `DATA_SCHEMA_VERSION` or any stored shape changed, section 6.4's five steps are all present, including a frozen old-version fixture and its test.
8. **Backup round trip:** once milestone 3 exists, the round-trip test runs and passes, and new data (new fields, plugin data) is covered by the fixture.
9. **Offline and PWA:** the build still emits the manifest and service worker; no network calls in app code (`git grep -nE "fetch\(|XMLHttpRequest|WebSocket|EventSource|https?://" src` shows nothing unexpected).
10. **No personal data:** `git ls-files | grep -iE "\.csv$|backup.*\.json$"` lists only made-up fixtures under `__fixtures__/`. No real names, emails, phone numbers or workout logs anywhere in the diff.
11. **Dependencies:** `git diff <tag>..main -- package.json` adds nothing beyond the allowed list in section 2, or the pull request gives a reason the reviewer accepts.
12. **iPhone checks:** list this milestone's iPhone checks for the owner, and record the answers. A failed iPhone check is CHANGES NEEDED.
13. **Screens:** before asking for the iPhone checks, look at the screens this milestone's tasks changed, and only those. Wait until the Deploy run for the last merge is green, so the live site (https://jfkincaid.github.io/workout-logger/) matches `main`.
    - **With Playwright MCP** (its `browser_` tools are in your tool list; the repository's `.mcp.json`, added by fix 3a, sets WebKit at iPhone size in light mode): open the live site, use made-up data only, and take one screenshot of each changed screen. Look for anything cut off, overlapping, hidden behind the tab bar or scrolling sideways. Don't use `browser_run_code_unsafe`. If the milestone changed colors or styles, also ask the owner for a dark mode screenshot of those screens. Never save screenshots into the repository.
    - **Without it** (for example a review run in a Claude Duet thread, whose computer can't download browsers): skip the screenshots and ask the owner for screenshots of the same screens with the iPhone checks, as before.
    - Screenshots never replace the owner's iPhone checks: desktop WebKit can't test the installed app, the screen lock, the wake lock or the chime. Say in the review log entry which way the screens were checked.
14. **Help matches the screens:** for each screen this milestone changed, follow its Help steps (`src/app/help/helpContent.ts`) on the screen or its screenshot. Every control Help names exists with that exact label, where Help says it is, and Help says "scroll to the bottom" wherever you have to scroll. README's "User guide" says the same. Help follows the "Help text" rules in CLAUDE.md. A wrong or missing step is a follow-up row.

## 4. Risk order for reading changed files

1. `src/storage/`, `src/core/backup/`
2. `src/plugin-host/`, `src/plugin-api/`
3. `src/core/services/`, `src/core/model/`
4. `src/plugins/`
5. `src/app/`, `src/ui/`
6. Config, workflows, docs

## 5. Milestone checklists

**M0 Scaffolding, CI and deploy**
- Strict TypeScript; scripts in task 1 exist; Vite base is `/workout-logger/`.
- Lint fails on a planted boundary break (shown in task 2's pull request).
- CI runs on pull requests; deploy runs on `main` only and publishes `dist`.
- Manifest, icons, service worker with update prompt that never reloads on its own.
- `.claude/settings.json` and `.claude/commands/` are committed, not ignored.
- iPhone: installs to the home screen, opens full screen, loads in airplane mode, safe areas and dark mode look right.

**M1 Core data layer**
- Types match section 4.2 exactly; database name is `workout-logger`.
- Repository contract tests are reusable (factory-based) and cover cascades, transactions and `replaceAll`.
- Services enforce limits and the single active workout; events fire once, after commit, never on a failed write.
- Exercise list test passes; seeding is idempotent and keeps archived built-ins archived.
- Platform service fails quietly when an API is missing.

**M2 First logging screen**
- A set is saved the moment "Log set" is tapped; no in-memory batching.
- Prefill and "Last time" follow section 10; warm-ups are marked and left out of "Last time".
- Swap is blocked when a card has sets; remove and discard confirm.
- In-progress workout resumes after a forced close; the 12-hour prompt works.
- iPhone: log, force-close, reopen with nothing lost; decimal and number keypads; no zoom on inputs.

**M3 Plugin host and backup**
- Plugin API matches section 5.1; CHANGELOG has an entry; `PLUGIN_API_VERSION` is 1.
- Host covers every status in task 22; a crashing plugin or slot leaves the core working.
- Plugin storage and settings are isolated by plugin id.
- Backup restore follows section 6.3's eight steps in order; bad files change nothing; undo works.
- Round-trip test is deep-equal, including plugin data and a kg set.
- CSV matches section 6.5's header and quoting.
- iPhone: back up to Files, restore from it, counts match; CSV opens in Numbers; nudge shows and clears.

**M4 Routines**
- Starting from a routine copies it; editing the workout never changes the routine.
- The routine diff counts only added, removed, swapped and reordered exercises.
- "Save changes to this routine?" changes the routine only on yes; targets survive for kept items.
- iPhone: the No and Yes paths from task 31.
- iPhone: routine editor screenshots in light and dark mode; Sets, Reps and Rest boxes and the move and remove buttons fit the width with no sideways scroll (also check 320 px wide in a desktop browser), as fix 29a set out; on the active workout card, the RIR chip row fits inside the card and "Last time" reads `RIR n`, not `@n`.

**M5 Rest timer**
- Timer state is a timestamp in plugin storage; remaining time is computed, not counted down.
- It survives reload and backgrounding; it clears on finish, discard and restore.
- The plugin reaches the core only through its context.
- The settings note about iPhone alerts is present.
- iPhone: lock the phone past the rest time, return, see "Rest ended ... ago"; chime plays with the app open.

**M6 History and editing**
- Editing a finished workout emits `workout.edited`; deleting emits `workout.deleted`; date changes recompute `localDate`.
- History is read-only through `ctx.history` and refreshes on events.
- Archived exercises still show by name in history.
- iPhone: edit last week's weight and see it in History.

**M7 Calendar**
- Week start follows the setting; months and leap years are right; days with two workouts list both.
- iPhone: grid fits the width with no sideways scroll.

**M8 Exercise library**
- Each-side weights and one-side reps (36a): `DATA_SCHEMA_VERSION` is 2 with the frozen `backup-v1.json` fixture and its test; a version 1 backup and a version 1 undo copy still restore; built-in presets match the task file's table (check the list in its pull request); custom exercises set them in the library; the logging screen gains no control, only the label words; workout detail, history and the CSV show them. Update MANUAL section 10's CSV line with the two new columns.
- Custom exercises create and edit; archive hides from the picker but not from history or routines.
- Built-ins can be archived, not renamed.

**M9 iPhone polish and version 1.0**
- Install hint shows only in a Safari tab.
- Wake lock fails quietly.
- CSP is in place with no console errors through a full log, backup, restore cycle.
- README user guide covers install, logging, routines, timer limits, backup, restore, CSV, updates.
- Version shows in Settings and `package.json` is `1.0.0`.
- Browser tests (fix 3a): the "Browser tests" CI job ran on the last merges and passed; the tests use web-first waits (`git grep -n "waitForTimeout" e2e` finds nothing); `retries` is 0; `e2e/` imports nothing from `src/`.

**M10 Cardio** (the range since `m9` also holds the follow-ups merged after version 0.9.0, from 38a to 35b; they were checked in their own pull requests, so read them in risk order but don't re-review them line by line)
- Schema version 5 with the frozen `backup-v4.json` and its test; files at versions 1 to 4 and an old undo copy still restore; restore refuses pieces on a strength exercise and sets on a cardio one; a database made at version 4 opens at 5 unchanged.
- Strength math ignores cardio: run the reviewer's own throwaway test with a workout that has both, and check that History's hard sets and volume and the Data screen's two cards give the same numbers with and without the cardio exercise. Logging a piece never starts the rest timer.
- `repeatPieces`, `actualOrder` and the 12-hour finish use pieces; swap is blocked once a piece exists; an exercise's `type` can't change after it is made.
- Timer (50, 51): schema version 6 with the frozen `backup-v5.json`; one timer per workout; pause and an ordinary finish log the running piece, the 12-hour finish discards it; a timed piece's `startedAt` plus `seconds` is its `completedAt` (to the second); the clock is right after a reload.
- CSV: the eight new columns, then `piece_started_at`, are last, strength rows otherwise unchanged, one row per piece with the strength columns empty.
- iPhone: log a steady treadmill walk and a bike interval session (Add interval, Repeat last 2), edit and delete a piece, check workout detail, History and the CSV, and that the entry row fits at 320 px in light and dark mode.

## 6. Recording the review

1. **STATUS.md review log:** add an entry at the top: date, "Milestone N", the model used, verdict, up to five findings in one line each.
2. **Follow-ups:** add a row to "Follow-up tasks" for each fix, numbered `NNa`, `NNb` after the task it belongs to, with a one-line fix description detailed enough to start cold, and the files to read and touch.
3. **docs/HISTORY.md:** add a dated entry at the top: what the milestone built, the verdict and why, any change to the plan and its reason.
4. **docs/MANUAL.md:** update the sections this milestone unlocks (each section says which milestone it needs) and remove "not yet" notes that no longer apply.
5. **Pull request and tag:** `main` only takes changes through pull requests (docs/MANUAL.md section 14), so commit the doc changes on a branch named `review-mN`, push it, and open a pull request titled like `Review: milestone 3 PASS` (the REST command in CLAUDE.md). On PASS or PASS WITH FOLLOW-UPS add the tag and date under "Milestone tags" in STATUS.md in the same commit. Cloud sessions can't push tags, so the owner makes tag `mN` as a GitHub release on `main` after merging (MANUAL section 6).
6. **Tell the owner** in plain words: the verdict, what the owner needs to do (iPhone checks, merges), and what the next task is.

## 7. Final gate (version 1.0.0)

Run with `/final-gate` on the Fable model, after milestone 9 passes. Its job is an independent last look, not a rerun of every review.

Reads: `PLAN.md`, this file, the STATUS.md table and review log, `docs/plugin-api.md` section 5.5 and `docs/storage-and-backup.md` sections 6.3 and 6.4. Then code by risk, sampling rather than reading everything:

1. Restore and migrations: `src/core/backup/restore.ts`, `migrate.ts`, `format.ts`, and their tests.
2. Repository: `src/storage/dexie/dexieRepository.ts` (transactions, `replaceAll`, cascades).
3. Plugin host: `src/plugin-host/host.ts` and `context.ts` (isolation, capabilities, migrations).
4. Logging writes: `logSet`, `finishWorkout`, `discardWorkout` in `src/core/services/workoutService.ts`.
5. One plugin end to end, chosen by the gate (usually `rest-timer`), to confirm it uses only its context.
6. Any file the review log flagged that a follow-up changed.

Checks: every general check in section 3 across the whole repository (from the first commit to `main`); all follow-up rows are `done`; every milestone has a PASS or PASS WITH FOLLOW-UPS tag; the owner confirms the M9 iPhone checks and one full backup-and-restore on the phone.

Verdict: **PASS** only if nothing would risk the owner's data, the boundaries hold, all checks pass and the iPhone checks are confirmed. Otherwise **FAIL**, with each reason and a follow-up row for it. Record it as in section 6 (review log, HISTORY.md, MANUAL.md, a pull request). On PASS, the owner makes tag `v1.0.0` as a GitHub release after merging.

## 8. Security check (after each milestone review)

Run with `/security-check` in a new session, after the milestone review merges. Read-only: never change app code; each code fix becomes a follow-up row, and each GitHub setting goes to the owner with click-by-click steps. Name the command `/security-check`, not `/security-review`, which is built into Claude Code. Background: the review of 2026-12-28 in docs/HISTORY.md.

1. **Text on screen:** `git grep -nE "dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function|document\.write" src` finds nothing. Links built from data start with `#` or are fixed addresses.
2. **Network:** `git grep -nE "fetch\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|https?://" src -- ':!*.test.*'` shows nothing new. The Content-Security-Policy in `index.html` is unchanged or stricter (`git diff <base>..main -- index.html`).
3. **Restore:** every stored field added since the base is checked on restore for type, range and length (`src/core/backup/format.ts`); timestamps, day strings and time zones use the checks from fix 24b; ids stay unique; a test feeds a bad value and shows nothing changed.
4. **CSV:** every text column goes through `csvField`, so the formula guard from fix 26a covers it.
5. **Packages:** `git diff <base>..main -- package.json package-lock.json` changes are named and explained in a pull request; `npm audit --omit=dev` shows 0; list any high finding from the full `npm audit` with the package that brings it in. Never run `npm audit fix --force`.
6. **Workflows:** `git diff <base>..main -- .github` is empty, or each change is explained to the owner in plain words. CI and Deploy keep `permissions:` blocks with no write access beyond Deploy's `pages` and `id-token`. Actions come from GitHub (`actions/...`) or are pinned to a full commit id.
7. **GitHub settings:** the `main` ruleset is active (pull request and the "check" and "Browser tests" checks required); Dependabot alerts and security updates, secret scanning and push protection are on; no open Dependabot alert is older than a week.
8. **Plugins:** new plugins import only `src/plugin-api`, `src/ui`, their own folder and `preact`; the capability list in `src/plugin-host/host.ts` is unchanged unless a task explains why.
9. **Updates:** `vite.config.ts` still has `registerType: 'prompt'`, and the update notice still waits while a workout is open.
10. **Help:** the "Security and privacy" section in Help and README (fix 40a) is still true.
11. **Pull requests:** every merged pull request since the base came from the owner's own sessions ("Task NN", "Fix", "Plan", "Review", "Security check") or from Dependabot.

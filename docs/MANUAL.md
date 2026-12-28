# Owner's manual

Your plain-English guide to running this project. Each milestone review updates the sections it affects. A section marked "after milestone N" won't work until that milestone is done.

Build sessions don't read this file, so it costs nothing to keep it detailed.

---

## 1. Words you'll see

- **Repository (repo):** the project's folder on GitHub, with every file and its full change history.
- **Clone:** your own copy of the repo on your computer. You make it once.
- **Commit:** a saved snapshot of changes, with a short message saying what changed.
- **Branch:** a separate line of work. Each task is built on its own branch so `main` stays working.
- **main:** the main branch. Whatever is on `main` is what goes live.
- **Push / pull:** push sends your computer's commits to GitHub; pull brings GitHub's newest commits to your computer.
- **Pull request (PR):** a request to add a branch's changes to `main`. You read it and press Merge.
- **Merge:** adding a pull request's changes into `main`.
- **Tag:** a name pinned to one moment in the history, like `m3` (end of milestone 3) or `v1.0.0`.
- **CI:** the automatic checks GitHub runs on every change (tests, type checks, build). A green check means they passed.
- **Deploy:** publishing the app to the web. Here it happens on its own after each merge to `main`.
- **PWA:** a website that installs to your home screen, opens full screen and works offline.
- **Session:** one conversation with Claude Code. `/clear` empties it so the next task starts fresh.
- **Model:** which Claude does the work. You switch with `/model`.

## 2. What each file is for

- `CLAUDE.md`: short rules every Claude session reads first.
- `PLAN.md`: the overview and a map of the other docs.
- `STATUS.md`: which tasks are done, milestone tags, and the review log. Glance here to see where things stand.
- `docs/tasks/`: one file per build task.
- `docs/milestones.md`: what each milestone delivers.
- `docs/architecture.md`, `data-model.md`, `plugin-api.md`, `storage-and-backup.md`, `ios-and-pwa.md`, `logging-screen.md`: the design detail builders read only when a task points them there.
- `REVIEW.md`: what reviews check.
- `docs/MANUAL.md`: this file.
- `docs/HISTORY.md`: what was decided, when, and why.
- `.claude/commands/`: the saved commands `/next-task`, `/review-milestone` and `/final-gate`.
- `.claude/settings.json`: stops Claude from reading big files that would cost you money and never help.

## 3. One-time setup on your computer

You need this only if you work outside Claude Duet (or want the option).

1. Install **Git** (git-scm.com), **Node.js** LTS (nodejs.org), and the **GitHub CLI** (cli.github.com).
2. Install either the **Claude desktop app** or **VS Code** with the **Claude Code** extension.
3. Open a terminal (on Windows, "Terminal" or "PowerShell"; on a Mac, "Terminal") and run `gh auth login`. Choose GitHub.com, HTTPS, and log in with your browser.
4. Pick a folder for projects, go there in the terminal (for example `cd Documents`), and run `gh repo clone <your-github-username>/workout-logger`. You now have a `workout-logger` folder. This is your clone.

## 4. Opening the project

- **Claude desktop app:** open the Code tab, choose the `workout-logger` folder.
- **VS Code:** File, Open Folder, choose `workout-logger`, then open the Claude Code panel.

Either way, Claude reads `CLAUDE.md` on its own and the saved commands work the same. First thing each time, type: `pull the latest from main` (or run `git pull` in the terminal).

## 5. Building a task

1. Start a fresh session (or type `/clear`). One task per session keeps cost down.
2. Pick a cheaper model for building with `/model` if you like (a Sonnet model is plenty for these tasks).
3. Type `/next-task`. Claude says which task it's starting, builds it, runs the checks, and gives you a pull request link.
4. Open the link. Wait for the green check. Press **Merge pull request**, then **Confirm merge**. (Or tell Claude "merge the pull request".)
5. If the task lists an iPhone check, do it a few minutes after merging, once the site has updated.
6. Repeat from step 1 until every task in the milestone shows `done` in STATUS.md.

If Claude says it's blocked, it tells you why. Usually a previous pull request isn't merged yet.

## 6. Reviewing a milestone

1. When a milestone's tasks are all `done`, start a fresh session and type `/review-milestone 3` (with the milestone number).
2. It runs the checks, reads only what changed since the last milestone, and asks you to do a few iPhone checks. Answer each one.
3. Verdicts:
   - **PASS:** tagged; start the next milestone.
   - **PASS WITH FOLLOW-UPS:** tagged; small fixes are listed in STATUS.md and `/next-task` does them first.
   - **CHANGES NEEDED:** not tagged. Fixes are listed in STATUS.md. Run `/next-task` until they're done, then run the same review again.
4. The review writes a short entry in STATUS.md and a fuller one in `docs/HISTORY.md`, and updates this manual.
5. The review's changes come as a pull request ("Review: milestone 3 PASS"). Merge it like a task's. On a pass, make the tag as a GitHub release: **Releases**, **Draft a new release**, **Choose a tag**, type `m3` (lowercase), pick **Create new tag: m3 on publish**, Target `main`, Title `Milestone 3`, **Publish release**.
6. Then start a fresh session and type `/security-check`. It checks for security problems (REVIEW.md section 8), changes no app code, and opens its own pull request for you to merge.

**Review screenshots with Playwright (after fix 3a).** Playwright is free, open-source browser software from Microsoft. Fix 3a adds a project setting (`.mcp.json`) that lets a review on your computer open the live app in Safari's engine at iPhone size and take its own screenshots of the screens that milestone changed. To use it, run the review in the Claude desktop app's Code tab (section 4), not in Claude Duet, whose computer can't download browsers. One-time setup:

1. Open the project in the Code tab and type `pull the latest from main`.
2. Start a fresh session. If Claude asks whether to use the "playwright" server from this project's `.mcp.json`, choose to allow it. If it doesn't ask, type `/mcp`, pick "playwright" and enable it.
3. The first review that uses it may say WebKit isn't installed. Let it run the install it offers (one download, roughly 100 MB), or type `npm run e2e:install` in the terminal yourself.

Without this setup the review works as before: it asks you for screenshots. Either way, it still asks you for the iPhone checks, because a computer can't test the installed app, the screen lock or the timer chime.

## 7. The final gate with Fable (after milestone 9)

1. Start a fresh session and type `/model`. Choose **Fable** from the list. (If it isn't listed, your plan doesn't include it.)
2. Type `/final-gate`. It reads the plan, the review log and the riskiest code, and asks you to confirm a few things on your iPhone, including one full backup and restore.
3. **PASS** tags version `v1.0.0`. **FAIL** lists each reason as a fix task; do them with `/next-task`, then run the gate again.
4. Switch back to a cheaper model with `/model` afterwards.
5. The final gate **passed on 2026-12-07**. To finish version 1.0.0:
   1. Merge the gate's pull request ("Review: final gate PASS").
   2. On github.com open the repo, **Releases**, **Draft a new release**. Under **Choose a tag** type `v1.0.0` (lowercase) and pick **Create new tag: v1.0.0 on publish**. Target: `main`. Title: `Version 1.0.0`. Press **Publish release**. This is the same as the milestone tags, with a different name.
   3. Nothing changes on your phone: the app you've been using is already version 1.0.0.
6. **Version 1.0.0 is on hold (2026-12-07).** You chose to let friends and family test first, so the app reads 0.9.0 once fix 38a merges. To take the `v1.0.0` release and tag off GitHub (your code and the live app don't change):
   1. On github.com open the repo and click **Releases** (right-hand side of the repo's front page).
   2. Click **Version 1.0.0**. Click the trash-can icon (**Delete**) at the top right of the release and confirm. If there is no release, skip to step 3.
   3. Deleting a release leaves its tag behind. On the Releases page click the **Tags** tab. Find `v1.0.0`, click the **...** to its right, choose **Delete tag** and confirm.
   4. Optional, after fix 38a merges: make a `v0.9.0` release the same way as in step 5 above, with tag `v0.9.0` and title `Version 0.9.0`, and tick **Set as a pre-release**.
   5. After testing: ask Claude to plan "version 1.0.0" (a small task that changes the number), build it with `/next-task`, run `/final-gate` again if you want a fresh check (suggested), and make the `v1.0.0` release as in step 5.
7. After version 1.0.0, a new feature or fix is planned as a new task (ask Claude to "plan a task for ..."), built with `/next-task` and merged the same way. `docs/HISTORY.md`'s final gate entry lists three small ideas the gate noted. Keep backing up (section 10).

## 8. Keeping cost down

- New session (or `/clear`) for every task and every review.
- Let `/next-task` choose; don't ask a builder to "look around the code".
- Don't paste large files or logs into the chat; point to the file name instead.
- Use the Fable model only for the final gate.

## 9. The live site and your iPhone (after milestone 0)

1. Turn on GitHub Pages once (during task 4): on github.com open the repo, **Settings**, **Pages**, and under **Source** choose **GitHub Actions**.
2. The app's address is https://jfkincaid.github.io/workout-logger/ (live since milestone 0).
3. On your iPhone, open that address in **Safari**, tap **Share**, then **Add to Home Screen**.
   Then, while still online, open the app once **from the new home screen icon** and leave it open for a few seconds. The home screen app keeps its own copy, separate from Safari, so it can only work offline after that first online open from the icon.
   To test offline: turn on airplane mode, swipe the app away to close it fully, then open it from the icon. It should load. iPhone may show its own alert saying to turn off airplane mode or use Wi-Fi to access data; that comes from iOS, not the app. Close it and the app keeps working.
4. Always use the home screen icon, not a Safari tab. On iPhone they keep separate data.
5. When the app shows "Update ready: Reload", tap it on the start screen (it never shows during a workout).
6. Logging works from milestone 2: Log tab, **Start empty workout**, **Add exercise**, then **Log set** for each set. Each set is saved the moment you tap. Back up after each workout or two (section 10).
7. The exercise library works from milestone 8: More, **Library**. Search and filter, open an exercise to see it, or tap **Create custom exercise** (also at the bottom of the Add exercise picker). A custom exercise sets **Weight is** (Total or Each side) and **How you do it** (Both sides together or One side at a time); these only change the words, like `50 each × 8`. Built-in exercises can be archived but not changed. Archiving hides an exercise from the picker; past workouts and routines keep it.
8. Version 1.0 works from milestone 9. **More, Help** has the user guide, works offline, and shows the version at the bottom (also at the bottom of Settings). **Done** on an exercise card folds it to the bottom; a finished workout keeps the order you did the exercises in. History shows a week card, and each finished workout a session card. Swipe in from the left edge to go back. Settings has **Keep screen on** and **Rest after warm-up sets**.

## 10. Backing up and restoring your data (after milestone 3)

Your workouts live only on your phone. Deleting the home screen icon deletes them, and iOS can clear storage when space runs low. Back up often.

- **Back up:** More, **Backup & export**, **Back up now (JSON)**. Choose **Save to Files** (iCloud Drive is a good place). The Log screen shows a reminder once you've gone more than 7 days without a backup (change the days in Settings; 0 turns it off).
- **Restore:** same screen, under **Restore from backup** choose the backup file, read the counts, tap **Replace all my data**. This replaces everything on the phone with the file's contents.
- **Undo a restore:** **Undo last restore** on the same screen, until you restore again.
- **Spreadsheet copy:** **Export sets (CSV)** gives one row per set for Numbers, Excel, R or Python. It can't be restored from. Each row has `logged_at`, the moment you first logged that set (edits don't change it), and the workout's `time_zone`, so it can be lined up with heart rate data. It also has `weight_means` (`total`, or `each` for one dumbbell, stack or side) and `sides` (`bilateral`, or `unilateral` when reps count per side); the `weight` column is always the number you typed. Since milestone 10, cardio is in the file too: one row per piece (a steady block or one interval), with `exercise_type` saying `cardio` or `strength`, then `piece_seconds`, `distance`, `distance_unit`, `speed`, `incline`, `level`, `piece_effort` and `piece_started_at` (filled only when the app's timer timed the piece). These nine columns are last; on lifting rows all but `exercise_type` are empty, and on cardio rows the lifting columns are empty.

## 11. Git cheat sheet

You rarely need these, since Claude does them for you. Say the words in quotes, or type the command.

| You want to | Say to Claude | Or type |
|---|---|---|
| Get the newest version | "pull the latest from main" | `git pull` |
| See where things stand | "what's the git status?" | `git status` |
| Go back to main | "switch to main" | `git checkout main` |
| See open pull requests | "list open pull requests" | `gh pr list` |
| Merge a pull request | "merge pull request 12" | `gh pr merge 12` |
| Throw away unsaved local changes | "discard my local changes" (careful) | `git restore .` |
| See recent history | "show the last 10 commits" | `git log --oneline -10` |

## 12. If you lose access to Claude Duet

Nothing is lost. Everything is in the repo. Do sections 3 and 4, then carry on with sections 5 to 7. STATUS.md shows where you left off.

## 13. When something goes wrong

- **A check fails on a pull request:** tell the build session "the checks failed, please fix", or start a fresh session and type `/next-task 14` (with that task number).
- **"Browser tests" fails on a pull request (after fix 3a):** don't merge it. Tell the build session "the browser tests failed, please fix". If a test fails once and passes when re-run with nothing changed, tell the next review: that test is flaky and needs a fix.
- **The site didn't update:** on github.com open the repo, **Actions**, and look for a red mark on "Deploy". Tell Claude what it says.
- **Claude wants to read a blocked file:** say no unless you know why it needs it.

## 14. Security settings on GitHub (one time, after 2026-12-28)

The security review of 2026-12-28 (docs/HISTORY.md) found that anyone or any coding session with push access could put code straight on `main`, and `main` publishes itself to every phone. These settings close that. Only you can change them. Do them in a computer browser at github.com, signed in.

**A. Lock `main` (most important, about 3 minutes)**

1. Open github.com/jfkincaid/workout-logger and click **Settings** (the last tab along the top of the repository).
2. In the left list, click **Rules**, then **Rulesets**.
3. Click **New ruleset**, then **New branch ruleset**.
4. **Ruleset name:** `Protect main`. **Enforcement status:** **Active**. Leave **Bypass list** empty.
5. Under **Targets**, click **Add target**, then **Include default branch**.
6. Under **Branch rules**, make sure **Restrict deletions** and **Block force pushes** are ticked.
7. Tick **Require a pull request before merging**. Leave **Required approvals** at 0: Claude's sessions open pull requests as you, and GitHub won't let you approve your own.
8. Tick **Require status checks to pass**, click **Add checks**, and add **check** and **Browser tests** (type each name and pick it from the list).
9. Scroll to the bottom and click **Create**.

From then on a push straight to `main` is refused, and Merge stays grey until CI passes. Reviews and security checks already come as pull requests.

**B. Turn on Dependabot (2 minutes)**

1. **Settings**, then **Advanced Security** in the left list (it may say **Code security**).
2. Next to **Dependabot alerts**, click **Enable**.
3. Next to **Dependabot security updates**, click **Enable**.
4. Leave **Dependabot version updates** off; it opens a pull request for every small update.

Dependabot then opens a pull request (from "dependabot", not "Task NN") when a package the app uses has a known weakness with a fix. Merge it once CI is green. If CI is red, don't merge it; ask Claude to plan a fix.

**C. Limit GitHub Actions (2 minutes)**

1. **Settings**, then **Actions**, then **General** in the left list.
2. Under **Workflow permissions**, choose **Read repository contents and packages permissions**, untick **Allow GitHub Actions to create and approve pull requests**, and click **Save** under that part.
3. Under **Fork pull request workflows from outside collaborators** (the wording may differ slightly), choose **Require approval for all external contributors** and click **Save**.

**D. Optional: approve each publish yourself**

1. **Settings**, then **Environments**, then **github-pages**.
2. Tick **Required reviewers**, type `jfkincaid`, pick yourself, and leave **Prevent self-review** unticked.
3. Under **Deployment branches and tags**, check that only `main` is allowed.
4. Click **Save protection rules**.

After each merge, the Deploy run waits. On github.com open **Actions**, the newest **Deploy** run, then the yellow **Review deployments** button, tick **github-pages**, and click **Approve and deploy**. It adds one click per merge; skip it if that's too much.

**Rules that need no setting**

- Merge only pull requests your own sessions opened ("Task NN", "Fix", "Plan", "Review", "Security check") or Dependabot's. Anyone can open a pull request on a public repository.
- Before merging, look twice at any pull request that changes files under `.github/`, `package.json` or `package-lock.json`, or the `Content-Security-Policy` line in `index.html`, and ask Claude what it does if the description doesn't say.
- Publish nothing else on GitHub Pages from this account. Every Pages site of an account shares the address jfkincaid.github.io, and with it the browser's storage, so another site there could read or erase workout data in a browser tab.

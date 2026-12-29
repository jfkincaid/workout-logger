# Project history

Dated decisions and review results, newest first. Each entry says what was decided and why. Reviews add entries at the top.

---

## 2026-12-29: Security check, 9 pass, 2 fail

**What was checked:** REVIEW.md section 8 on `main` at e9b7f0e, comparing with the `m10` tag (no earlier "Security check" entry). Pull requests 139 to 164. Model: Sonnet 5.6 (claude-sonnet-5-6).

1. Text on screen: pass. No HTML sinks; data-built links start with `#`, and the only other one is the local file download.
2. Network: pass. No network calls or addresses in `src`; `index.html`, and so the Content Security Policy, is unchanged.
3. Restore: pass. New fields `notStarted` and `cardioStyle` accept one value each and have bad-file tests that show nothing changed; the fix 24b checks are in; the new `rateEachRound` setting is type-checked on read.
4. CSV: pass. Every column, including the new `cardio_style`, goes through `csvField`.
5. Packages: pass. `package.json` changes only the version (0.9.0 to 0.10.0, pull request 141); `package-lock.json` was not opened (blocked), only seen to change two lines. `npm audit --omit=dev` shows 0. Full audit: 10 findings, 2 high (`domutils`, and `css-select` above it, brought in by `@preact/preset-vite`), build tools only.
6. Workflows: pass. The one change makes CI's token read-only (fix 3e); only `actions/...` actions.
7. GitHub settings: **fail**. The ruleset requires "Browser tests" but not "check". Dependabot alerts and security updates, secret scanning and push protection are on; 7 open alerts, all under a week old.
8. Plugins: pass. No new plugins; `src/plugin-host` unchanged.
9. Updates: pass. `registerType: 'prompt'`, and the notice still waits while a workout is open.
10. Help: **fail** (wording only). The README bullet puts Backup & export under Settings (fix 40b). Help and the fix 40a paragraphs are true.
11. Pull requests: pass. All 26 came from this repository under Joel's account. 141 and 155 lack the usual title prefix.

---

## 2026-12-29: Timer tucked away on boxing cards (fix 43d)

**What happened:** trying the new rounds card, Joel added Boxing (Sparring) and got rounds of 0:02, 0:01 and 0:13 marked timed, and thought the card defaulted to live timing. It opens with typed boxes, but Start sat beside Log at the same size, and Next ended one round and started the next at once, counting the rest as round time. Joel picked "Tuck the timer away".

**Decision:** on rounds cards, Log stands alone with a small Time a round link under it, and the timer has Stop and Cancel but no Next. Other cardio cards keep Start and Next. Joel also asked for a fuller boxing entry in Help, so the Cardio section gets Log boxing rounds, Time a round, and Choose how to log boxing, which gives each way of entering boxing data with its pros and cons.

**Plan change:** follow-up fix 43d.

---

## 2026-12-29: Boxing logged as rounds (fixes 43b and 43c)

**What happened:** Joel noticed that the boxing cards show Min, Sec, Miles and Effort, like a treadmill, and asked whether they should be rounds, with research on how exercise scientists record boxing. The planner found that every boxing study counts rounds × round length × rest and none records distance, wrote it up with references, and drew a rounds card. Joel asked about default round length, part minutes and when rounds get logged, then chose: "Keep the time logging as you had originally — do the standard 3 mins", and for effort per round, "Settings switch, off at first".

**Decision:** an optional `cardioStyle: 'rounds'` on the four boxing built-ins (schema version 8). Their card drops Miles, reads in rounds, opens at 3:00 and remembers the last length, and has a Rounds box that logs several rounds at once, because with gloves on most rounds will be typed in afterward. Effort per round is hidden until the Rate each boxing round setting is on, since only the whole-session rating is well supported. No rest box: timed rounds already give rest in the CSV.

**Plan change:** follow-up fixes 43b (data) and 43c (card).

---

## 2026-12-28: Security review, six fixes and a repeatable security check

**What happened:** Joel asked for security reviews so a malicious actor could not abuse the app, with the vulnerabilities found, and a short note for users about anything that can't be fixed. The planner did a read-only review of `main` at 4e38134 (version 0.10.0) and the repository's GitHub settings. Report: "Workout Logger security review" (Claude Doc, 2026-12-28).

**Findings:** the app code held up. No text is ever drawn as HTML, there are no network calls or outside addresses, the Content Security Policy blocks outside scripts, restore drops unknown fields (so prototype pollution doesn't get through), and plugins stay inside their boundaries. `npm audit --omit=dev` shows 0; the full audit shows 10 advisories (2 high) in build tools only (domutils, css-what, minimatch, glob), which never reach the phone. The weak spots:

- High: `main` had no branch protection or ruleset, and two review commits had gone straight to it. Any session with push access could skip CI, and Deploy publishes `main` to every phone. GitHub setting (MANUAL section 14, part A).
- Medium: Dependabot alerts and security updates were off (MANUAL section 14, part B). A crafted backup could pass restore with a made-up time zone or date and make screens throw (fixes 24b, 6a). A backup someone sends could replace all data, and a second restore replaces the undo copy (fix 25a). Every Pages site on jfkincaid.github.io shares one browser storage (a rule in MANUAL section 14). Anyone can host a look-alike copy of this MIT app, and later a fake donation link (can't be fixed: user note, fix 40a).
- Low: CSV text starting with = + - @ runs as a spreadsheet formula (fix 26a; the apostrophe it adds will show in R for those few cells). The CI workflow had no `permissions:` block (fix 3e, MANUAL section 14 part C). The app can be framed by another site (fix 6a). No app lock, and backups are readable files (user note, fix 40a). Accepted as is: `style-src 'unsafe-inline'`, which Preact's style attributes need; restored settings, which the settings service already checks on every read; first-party actions pinned to major versions.
- Not checked (blocked in the cloud session): Actions and Pages settings, Environments, collaborators, deploy keys, Joel's other repositories, the live site's headers.

**Decision (Joel, "Write the plan"):** fixes 3e, 6a, 24b, 25a, 26a and 40a. REVIEW.md section 8 and a `/security-check` command (not `/security-review`, which is built into Claude Code) run after each milestone review. Because `main` now takes changes only through pull requests, `/review-milestone`, `/final-gate` and REVIEW.md section 6 open a pull request instead of pushing to `main`, and Joel makes the tag as a GitHub release after merging, as he already does. The donation sentence in the user note waits until a donation link exists.

**Plan change:** six follow-up rows; REVIEW.md sections 6, 7 and new 8; CLAUDE.md "Reviews"; MANUAL sections 6 and 14; `.claude/commands/` gains `security-check.md` and the two review commands open pull requests.

---

## 2026-12-28: Clear, step-by-step Help (fix 41b) and a Help rule for every task

**What happened:** Joel found that Help says "tap Edit, then Archive routine", but Archive routine sits at the bottom of the routine screen, so you have to scroll to find it. He asked that all instructions be clear and concise and never leave the user hunting. The planner checked every Help line against the screens and found about a dozen like it: two kinds of ⋯ menu with Help not saying which one has Pause, a "Library tab" that doesn't exist (Library is under More), Safari's Share button moved into its ⋯ menu on iOS 26, a Resume message that is gone after about 8 seconds, no steps to make a routine, and a nine-sentence Cardio paragraph.

**Decision:** Help is rewritten as eleven sections, each a few headings named for one thing to do, with short numbered steps that start from the tab or screen, controls in bold exactly as labeled, and "scroll to the bottom" where needed. README's user guide says the same. A "Help text" rule in CLAUDE.md makes every task that adds, moves or renames a control update Help in the same pull request, and REVIEW.md item 14 has reviews follow the Help steps on the changed screens. Evidence: general guidance on writing task instructions (one task per heading, start from where the user is, name controls as labeled); no study on this app's Help.

**Plan change:** follow-up fix 41b; new rule in CLAUDE.md and REVIEW.md.

---

## 2026-12-28: Use button and an Edit link on routine rows (fix 29d)

**What happened:** after fix 29c, Joel said the Help doesn't explain well how to open a routine, and asked whether tapping the name is intuitive or whether an Edit button would help without cluttering the screen. The planner pointed out that **Open** sounds like it opens the routine but starts a workout, and suggested renaming it and adding a chevron (›) after the name. Joel noticed the chevron would seem to point at the button. The planner then suggested a small blue Edit at the end of the grey line under the name, and Joel said "Yes I like that".

**Decision:** the button reads **Use** (on Routines and on Log, so it has one name). The grey line reads "6 exercises · Edit", with Edit in the accent blue, inside the same link as the name, so the whole left side still opens the routine. No chevron and no second button. Help and README say Use starts a workout and the name or Edit opens the routine to change or archive it. Evidence: general interface guidance that a button's label should say what it does, and that a tappable item should look tappable; no study on this exact row.

**Plan change:** follow-up fix 29d.

---

## 2026-12-28: See archived routines and bring them back (fix 29c)

**What happened:** Joel asked whether he could see archived routines and put them back into use. He can't: Archive routine hides a routine from every screen, though the routine service already keeps it and can unarchive it. Exercises already do this (the Library's Archived box and the exercise page's Unarchive button). Joel said "Write the plan".

**Decision:** mirror exercises. The Routines tab gets a Show archived box, shown only when a routine is archived and off each visit, so it stays out of the way. Archived routines read Archived · N exercises and have no Open button, so they can't start a workout; Log is unchanged. An archived routine's screen has Unarchive routine, one tap with no confirm since it's easy to undo. No data or service change.

**Plan change:** follow-up fix 29c.

---

## 2026-12-28: Start workout button (fixes 18h and 18i)

**What happened:** testing the new picker, Joel found that the workout clock starts the moment a workout is made, so building one before the gym counts as training time. He asked for a Start workout button like Finish workout, a mockup, and what UX research says. The planner drew the building, auto-started and running states, plus a small Start in the header as another option, and Joel said "Write the spec".

**Decision:** a new workout opens not started: "Not started" in place of the clock and a full-width Start workout button where Finish sits. Logging the first set or cardio piece, or starting a cardio timer, also starts it at that moment, so a forgotten tap costs nothing and no set is earlier than the workout's start (the heart-rate join stays right). Start time, date and time zone are reset when it starts. Log's buttons read New workout and Open. Evidence: no study of when a lifting app's clock should start; general interface research (show which state you're in with two cues; user control and an easy way out) and common app practice (Hevy starts at once; some apps preview, then Start; Apple Watch credits a workout started late).

**Plan change:** follow-up fixes 18h (data and service, schema version 7) and 18i (screens).

---

## 2026-12-28: Picker filters as a type switch and two menus (fix 14a)

**What happened:** Joel found the exercise picker's filter chips hard to scan: 29 chips in one block, Cardio among the muscles, two chips reading Other, and stray bullet dots in the list. He sketched labeled rows (Equipment, Muscle, Cardio). The planner drew four layouts on a mockup page: his labeled rows, tabs, sideways rows with a color per group, and a type switch with two menus. Joel asked to see the last in detail (Cardio, Barbell, Machine, scrolled), liked it, asked whether going back would be hard (no: only the controls change, the filtering is one shared function), and said "Write the spec".

**Decision:** All / Strength / Cardio switch, then Equipment and Muscle buttons that open a short list; Cardio hides both; a count line; picker filters pinned while the list scrolls; the same controls in the Library. It keeps about 12 exercises on screen instead of 2 or 3, at the cost of 2 taps per filter instead of 1. Evidence: well-supported principles (grouping, 44 point targets, not relying on color alone, not hiding a set filter), but no study compares these layouts for an exercise picker.

**Later, not planned:** one-tap muscle buttons in a sideways row, if two taps feel slow at the gym.

**Plan change:** follow-up fix 14a.

---

## 2026-12-28: Milestone 10 review, cardio: PASS

**What the milestone built:** cardio next to lifting. Twelve built-in cardio exercises (eight machines and outdoor, four boxing) and custom ones; a cardio card on the Log screen where time is logged in pieces (one steady block or several intervals, with Add interval and Repeat last 2); a Start, Stop and Next timer that survives a lock or reload; editing and deleting pieces during and after a workout; cardio in workout detail, History, routines, the Library's Cardio filter and the CSV (nine new columns at the end). Stored data went from schema version 4 to 6, with a frozen backup file and test for each step. The range since `m9` also holds the follow-ups from 38a to 35b (pause, resume, session effort, exercise notes, the Data screen), each checked in its own pull request.

**Verdict: PASS**, tagged `m10`. All checks, CI and deploy are green (806 tests). Old backups (versions 1 to 5) and old undo copies still restore, and restore refuses cardio data on a lifting exercise and the reverse. The reviewer's own throwaway test showed hard sets, volume and both Data cards are the same with and without cardio in a workout. The timer and piece rules in the service match the plan. Joel did all eight iPhone checks on 2026-12-28: "They all pass!" No follow-ups.

**How the screens were checked:** the Playwright connection did not load in the cloud session, so the reviewer served the built app there and looked at the cardio card, timer, edit sheet and piece list in Chromium at 320 px in light and dark; Joel's iPhone covered Safari, the lock screen and the installed app.

**Note for later, no fix planned:** a timer stopped within its first second is stored as 1 second, and a timer left running over 24 hours is capped at 24 hours, so in those two cases a timed piece's start plus its seconds is not exactly its end.

**Plan change:** none.

---

## 2026-12-27: Boxing built-ins (task 43a)

**What happened:** Joel asked for a deep dive on how apps and the research track heavy bag work and sparring, for his son, who lifts and boxes. The planner found that rounds, minutes and the 0 to 10 session rating are the research-backed way, which the cardio plan already does; sensor punch counts are rough and head impacts need special mouthguards. Joel said "Write the plan" to adding boxing to the built-in list.

**Decision:** four built-in cardio exercises, Boxing (Heavy Bag), Boxing (Pads), Boxing (Sparring) and Shadowboxing, with no machine settings; one piece per round, rest not logged. Separate exercises because the kinds of session load differently and only sparring has head contact. Seeding skips a built-in whose name a user's exercise already has. No punch counts, head-impact counts or bell timer.

**Later, not planned:** a Data line for sparring rounds per week, with no limit, since none is known.

**Plan change:** milestone 10 gains task 43a; section 4.6 has the research.

---

## 2026-12-27: A Start and Stop timer for cardio (tasks 50, 51)

**What happened:** Joel asked whether he starts and ends a cardio session so the timing is right. In the milestone 10 plan he types the minutes, and a piece's start is only a guess. He said yes to planning a timer, then "Write the plan".

**Decision:** Start, Stop and Next on the cardio card, with only the start moment stored (`WorkoutExercise.timerStartedAt`) so a lock or a reopen loses nothing, and timed pieces carry `startedAt` for an exact heart rate join. Stop opens the edit sheet for miles and effort; Next starts the next interval with no gap. Pause and Finish stop it; the 12-hour finish discards it. Schema version 6, and one more CSV column, `piece_started_at`. Typing minutes stays. Built after task 49, since it uses the edit sheet (46) and the CSV (48).

**Plan change:** milestone 10 grows to tasks 42 to 51; docs sections 4.6, 6.5 and 10 describe the timer.

---

## 2026-12-27: Milestone 10, cardio (tasks 42 to 49)

**What happened:** Joel asked how to add cardio (treadmill, elliptical, running, walking). The planner proposed cardio as a second kind of exercise that logs time; Joel asked for both steady blocks and intervals, asked about boxing out of curiosity, then said "write up the plan".

**Decision:** exercises get a `type`, strength or cardio. A cardio exercise logs pieces of time (minutes required; miles, machine settings and a 0 to 10 effort optional); a block is one piece, intervals are several, with **Add interval** and **Repeat last 2** hidden until used. Pieces live on the workout exercise, not in the sets table, so volume, hard sets, last time's sets, the Data screen and the rest timer can't pick them up. Schema version 5. Eight cardio built-ins; boxing and the rest are custom cardio exercises. No machine calories. Research and the full design: `docs/data-model.md` section 4.6.

**Refined from the first proposal:** the first idea was one machine setting per piece. Treadmills now offer speed and incline, and ellipticals level and incline, because incline changes the effort of walking about as much as speed does (ACSM walking equation). Each exercise lists its own settings: bikes, rowers and stair climbers show one box (level), outdoor walks and runs none. Joel can switch treadmills back to one setting before task 43.

**Later, not in this milestone:** a Data card for weekly cardio minutes against the 150-minute guideline. Counting vigorous minutes double needs a moderate or vigorous rule that the research doesn't settle well, so that spec should decide it with Joel.

**Plan change:** PLAN.md's non-goal on cardio now notes milestone 10; milestones.md, REVIEW.md (M10 checklist), and docs sections 4.6, 6.5 and 10 describe it.

---

## 2026-12-24: A Data screen, built on the phone (fixes 35a, 35b)

**What happened:** Joel sent his latest CSV export (about three weeks of workouts) and asked which charts and analyses fit this much data, whether they can run with nothing but the data on the phone, and to see the code so he can learn from it. A planning page ("Data tab: sample charts and plan", Claude artifact) showed five sample charts from his export (kept off the repository, which holds no real workout data), research for each, a data check, and a code walkthrough with R beside the TypeScript.

**Decision (Joel, 2026-12-24, "Write the spec"):** a new built-in `data` plugin with a Data screen under More. Fix 35a adds hard sets per muscle per week (this week and the 3 before); fix 35b adds a Lifts card with each lift's best set per session and a plain note such as "Same weight, 1 more rep". Charts are HTML and small inline SVG in the plugin's own folder, with no chart library or new package; the app's `connect-src 'self'` policy already keeps the data on the phone. Shared chart pieces move to `src/ui` only when a second plugin needs them.

**Why these two first:** they mean something with three weeks of data. Rest between sets and a RIR mix are also ready and can follow; weekly session load needs about 4 weeks of effort ratings given at Finish, trend lines about 6 sessions per lift, and control charts 8 to 10. The acute-to-chronic workload ratio is left out on the evidence (Impellizzeri 2020).

**Open, for Joel:** whether Data stays under More or takes a tab in the bar (one of today's tabs would move to More), and whether the entry row should keep prefilling RIR: most of his working sets carry the same RIR, and fix 19a's prefill carries RIR forward. The export also had a few working sets with no RIR that look like warm-ups; those are his to edit, and 35a's "no RIR" line will point them out.

**Plan change:** none to PLAN.md. Architecture sections 3.2 and 3.4 list the new plugin.

---

## 2026-12-12: Yellow pause and starting numbers from last time (fixes 18g, 19a)

**What happened:** At the gym Joel asked for a yellow pause button, and for a new session to start an exercise at last time's early warm-up numbers instead of the last working load.

**Decision (Joel, 2026-12-12, "Yes to both"):** fix 18g makes the Paused bar and the Pause workout menu button yellow with dark text, from two new theme colors; Resume stays blue. Fix 19a makes the entry row follow last time's sets in order: its warm-ups first with the Warm-up chip on, then its working sets, then a copy of the previous set as before. The plan matches warm-ups and working sets separately, so a skipped or extra warm-up doesn't shift the working sets; while last time's working sets last, set 2 starts at last time's set 2 even if set 1 went heavier today. This is a logging convenience, not training advice, so no research check was needed. Named 18g (pause, task 18's family) and 19a (task 19 brought in last time's numbers); 18g is built first, and the two touch different files.

**Plan change:** none to PLAN.md. Section 10 of `docs/logging-screen.md` now describes both.

---

## 2026-12-12: Notes on each exercise in a workout (fix 18f)

**What happened:** Joel asked for a note on each exercise during a workout, plus a CSV column. Each workout exercise already has a `notes` field in the data and backups, with no screen.

**Decision (Joel, 2026-12-12, "Make the task"):** fix 18f adds Add note / Edit note to the exercise card's ⋯ menu, shows the note under the exercise's name during the workout and on its detail page, and adds `exercise_note` as the last CSV column, after 18e's `session_effort_at`, repeated on each set row. No data change. Named 18f so it is built after 18e, which changes the same detail screen and CSV. Showing last time's note beside "Last time" was offered as an extra; Joel didn't pick it, so it is left for later.

**Plan change:** none to PLAN.md.

---

## 2026-12-11: Workout end time in the CSV moved to its own fix (3d)

**What happened:** Joel asked for a task to add `workout_end` to the sets CSV, so workouts line up with heart rate data, if it was cheap. Fix 18e already planned it together with its two effort columns, but 18e is a large build (schema version 4, a new sheet, a setting).

**Decision (Joel, 2026-12-11, "let's get a task going for the workout_end column"):** fix 3d adds only `workout_end` (the saved `finishedAt`) as the last column, after `workout_paused_seconds`, with no data change. It sorts first among open follow-ups, so it ships before 18e; 18e now depends on 3d and adds `session_effort` and `session_effort_at` after it. The final column order in section 6.5 is unchanged.

**Plan change:** none to PLAN.md.

---

## 2026-12-11: GitHub commands for cloud sessions; fix 3c planned

**What happened:** a builder in a Claude Code cloud session (Joel's Code tab) found that GitHub's GraphQL is blocked there, so `gh pr list`, `gh pr create` and `gh pr checks --watch` fail with HTTP 403, and that WebKit can't be installed, so `npm run e2e` can't run. It also saw `LogScreenPause.test.tsx` fail once in CI with `cancelAnimationFrame is not defined` on the Task 18c pull request.

**Decision (Joel, 2026-12-11, "Write it"):** CLAUDE.md gets a "GitHub commands and cloud sessions" note with `gh api` (REST) commands for listing and opening pull requests, reading CI and re-running failed jobs; these are now the only way, since they work locally too. Rules 3, 7 and 9 and `/next-task` steps 1 and 6 use them. In a cloud session the browser tests are left to CI's "Browser tests" job, which must pass before a task is reported ready; a run stuck past its timeout while the other run passed is reported to Joel instead of waited on. Fix 3c stops the flaky test; it sorts first, so it is built before 18d.

**Plan change:** none to PLAN.md.

---

## 2026-12-11: Session effort rating planned (fix 18e)

**What happened:** Joel chose session load (how hard the whole workout was × its minutes, Foster's session-RPE) for a future calendar chart on 2026-12-09, and asked for a one-tap effort rating after Finish so the chart doesn't have to guess effort from set RIR.

**Decision (Joel, 2026-12-11, "Write the spec"):** after Finish workout and any routine question, a sheet lists 0 to 10 with Foster's words; one tap saves, "Not now" skips. The workout's page has an Effort row to rate, change or clear it later. A Settings checkbox, on by default, turns the question off. Workouts gain `sessionEffort` and `sessionEffortAt` (schema version 4, after 18b's version 3); the CSV gains `workout_end`, `session_effort` and `session_effort_at` as its last columns. Built after 18d: the second Finish after a resume shows the earlier answer, and the finished message with Resume now waits until the questions close, so it never sits over a sheet (18d's "Dialog closed" test changes in 18e).

**Research note:** the method asks about 30 minutes after the session. Cycling and boxing studies found ratings from 5 minutes on matched; the one lifting study on timing (Singh 2007) found 5 and 10 minute ratings differed from 30 minutes. Thin evidence, so the rating time is saved and the number can be changed later. Sources are in the task file.

**Plan change:** none to PLAN.md. Sections 4.2, 4.3, 6.5 and 10 are updated ahead of the build. Load itself is left to the future chart plugin.

---

## 2026-12-09: Pause, Finish at the bottom and resume planned (fixes 18b, 18c, 18d)

**What happened:** after real workouts, Joel asked to pause a workout (a phone call, or a machine taken for longer than a normal rest), to carry on after tapping Finish too early, and to move Finish away from the first card's Done button, which sits just below it.

**Decision:** three follow-ups, built in this order. 18b adds Pause workout to the header menu; pauses are saved on the workout and left out of workout time, which also keeps the session load measure Joel chose for a future calendar (average effort × minutes, after Foster's session-RPE) honest. It changes the stored shape (schema version 3, with migration) and adds a last CSV column. 18c moves Finish to a full-width button below Add exercise. 18d lets a workout finished in the last 12 hours be resumed from the finished message or its detail screen, with the gap saved as a pause.

**Note:** a one-tap session effort rating after Finish is being planned separately; 18c and 18d say how it fits.

**Plan change:** none to PLAN.md. Section 10, the `Workout` type (section 4.2) and the CSV header (section 6.5) are updated ahead of the builds.

---

## 2026-12-07: Version 1.0.0 withdrawn for testing; fix 38a planned

**What happened:** Joel used the app at the gym on his iPhone 18 Pro. A swipe up that starts on the tab bar, or on the strip below it, drags the whole app, and a grey strip shows under the tab bar even at rest. A swipe at the end of the list of cards bounces and springs back, the normal iPhone behaviour. The iPhone SE 2 doesn't show the strip.

**Cause:** a known iPhone bug (WebKit bug 301994, since iOS 26.1, still open) makes a home screen app's page about 62 points shorter than the screen on phones with a Dynamic Island. The app's frame was sized to that page and not pinned, so the strip shows the page background and the whole page can be dragged. The `overscroll-behavior` rules from task 38 didn't stop it.

**Decision:** keep the in-list bounce (Apple's own apps keep it; it shows you've reached the end). Pin the frame so only the cards scroll, paint any strip iOS leaves in the tab bar's colour, and tidy the bounce rules that pinning makes unneeded (Joel asked for the tidy-up). Fix 38a.

**Decision:** Joel withdraws version 1.0.0 until friends and family have tested the app. The app reads 0.9.0 from fix 38a (Joel picked 0.9.0 over 0.5.0: "nearly done, in testing"), so testers never see the number go backward. Joel deletes the `v1.0.0` release and tag on GitHub. After testing, a small task sets `package.json` to 1.0.0; Joel then decides whether to run `/final-gate` again (suggested, since code has changed since the gate) and makes the `v1.0.0` release.

**Plan change:** none to PLAN.md. `/final-gate` and REVIEW.md section 7 still tag `v1.0.0` on a pass.

---

## 2026-12-07: Final gate, PASS (version 1.0.0)

**What the gate checked:** an independent last look on the Fable model, on `main` at 06e21df, after fix 3b merged. Every milestone from `m0` to `m9` is tagged and every task and follow-up row is `done`. `npm ci`, `npm run check` (544 tests) and `npm run build` pass; CI, the browser tests and the deploy are green on the last merge; every `git grep` check in REVIEW.md section 3 is clean across the whole repository. The gate then read the riskiest code in REVIEW.md section 7's order: restore, migrations and the backup format; the Dexie repository; the plugin host and context; `logSet`, `finishWorkout` and `discardWorkout`; the Rest timer and Backup plugins end to end; and the files earlier reviews flagged (`LogScreen.tsx`'s stale finish, the Calendar's imports, `nav.ts`).
**Verdict and why:** PASS. Nothing found would lose or corrupt Joel's data, the plugin boundaries hold, all checks pass and the iPhone checks are confirmed. The gate wrote three throwaway tests (not kept) on the real Dexie repository with fake-indexeddb. (1) Awkward but legal data went in through the real services, then backup, restore over a freshly seeded database and a second backup: the two files' data were deep-equal, each table read back equal to what was stored, seeding afterwards added nothing, and Undo last restore brought the earlier data back. Bad numbers (`NaN`, `Infinity`, 2.5 reps) were refused before storing, which matters because JSON would turn them into `null` and the restore check would then refuse the whole file. (2) A restore that fails partway through the database write (a file that passes every file check but breaks the unique `builtinKey` index) left every table as it was, saved no undo copy and sent no event; nine other bad files also changed nothing. (3) A database created at schema version 1 opened under version 2 with its rows and its `meta` table intact. For the boundaries, the gate planted fifteen breaks (a plugin importing the core, storage, the host, the app, another plugin and Dexie, and calling `fetch` and `WebSocket`; the core importing a plugin and Dexie) and lint failed every one; they were removed. Joel confirmed on his iPhone on Dec 7 that the milestone 9 checks all pass and that a full backup to Files, restore and count check passed with the counts matching.
**Notes for after 1.0 (not blockers, no data risk):** (1) If the database can't be opened at startup (for example storage is full, or iOS is in a mode that blocks it), `boot()` in `src/main.tsx` fails silently and the app shows a blank page with no message. The data isn't harmed, but a plain "Couldn't open your data. Close the app and open it again." screen would be kinder. (2) `createBackupBlob` records `core.lastBackupAt` as soon as the file is built, even if the share sheet is then cancelled. Nothing reads that setting for the reminder (the Backup plugin keeps its own date and only sets it when the share isn't cancelled), so it has no effect today; a later tidy-up could drop one of the two. (3) The file checks don't look for two in-progress workouts or repeated ids, which only a hand-edited backup could have; repeated ids are harmless (the last one wins) and a second in-progress workout would sit unseen. These are ideas for a later version, to be planned as tasks if Joel wants them.
**Plan change:** none. The gate ran in a cloud session that pushes only to its own branch, so, as with the milestone reviews, the verdict goes in through a pull request and Joel makes the `v1.0.0` tag as a GitHub release on `main` after merging it (Joel's choice, Dec 7). MANUAL section 7 has the steps.

## 2026-12-07: Milestone 9 review, PASS WITH FOLLOW-UPS (3b)

**What milestone 9 built:** the iPhone polish for version 1.0. Exercise cards get a Done button that folds them to the bottom (37c); a separate rest time after warm-up sets (37d); sheets drawn over the whole screen (33c); a swipe in from the left edge goes back (37e); a finished workout keeps its exercises in the order they were done, so a forced change of order no longer asks to change the routine (37f); session and week summary cards in History (37g); the install hint and iOS fit (38); Keep screen on, with timed choices (39, 39a); a Content Security Policy and privacy note (40); custom names in title case (37h); the README user guide and version 1.0.0 (41); a built-in offline Help screen (41a); and browser tests in CI (3a).
**Verdict and why:** every check passes (544 unit tests, build, browser tests, greps, no stored data change) and Joel's iPhone checks all passed on Dec 7. One small gap becomes follow-up 3b: task 38 hides sideways overflow on the page and the main area, so the 320 px browser test can't see a too-wide card, which would be cut off rather than scroll. That's a test fix with no risk to data, so the milestone passes. The screens were checked on Joel's phone, without screenshots, since a Claude Duet thread can't run Playwright MCP.
**Plan change:** none. Next comes 3b with `/next-task`, then `/final-gate` on Fable, which tags `v1.0.0`.

## 2026-12-07: Browser tests in CI and review screenshots (3a)

**Decision:** Add follow-up fix 3a, with its own task file, built before task 41 so the milestone 9 review can use it. Six Playwright tests run the built app in WebKit (Safari's engine) at iPhone size in a new "Browser tests" CI job on every pull request: the app loads with no console errors, a workout is logged, finished and shown in History and the Calendar, tab icons are distinct, a sheet covers the tab bar, nothing scrolls sideways at 320 px, and light and dark both load. `@playwright/test` joins the allowed dev dependencies (architecture section 2). A pinned Playwright MCP setting (`.mcp.json`) lets a review on Joel's computer take its own iPhone-size screenshots of only the screens a milestone changed (REVIEW.md section 3, item 13); without it, reviews ask Joel for screenshots as before. `/next-task` now waits for a pull request's CI checks and fixes failures.
**Why:** Joel asked on Dec 7 whether Playwright MCP was worth it and said "Write it as a task". Two bugs reached his iPhone that jsdom tests couldn't see (the tab icons fixed in 36c, the menu under the tab bar fixed in 33c). Playwright is free and open source. It's a follow-up row with a task file rather than a one-line row because it spans config, CI, lint and six tests. Against flakiness (36d), the tests use only web-first waits, never fixed sleeps, `retries` is 0 so a flake fails loudly, and the builder must pass a ten-repeat run. Claude Duet threads can't download browsers (checked Dec 7), so screenshots by MCP need the review to run in the desktop app's Code tab. Neither replaces Joel's iPhone checks: desktop WebKit can't test the installed app, screen lock, wake lock or chime.

## 2026-12-06: Capitalize custom exercise names (37h)

**Decision:** Add follow-up fix 37h, built before task 41. When a custom exercise is created or renamed, the first letter of each word is capitalized and no letter is ever lowercased, so "cable fly (rope)" saves as "Cable Fly (Rope)" while "RDL", "EZ-bar" and "Hammer Strength" stay as typed. A word starts after a space, `(` or `/`, not after a hyphen or apostrophe. Small words (a, an, and, as, at, by, for, in, of, on, or, the, to, with) stay as typed unless they come first in the name or first inside parentheses, so "clean and press" saves as "Clean and Press". The name field shows what was typed until Save. Names already saved, and names in old backups, are left as they are; saving other changes never rewrites them. The duplicate check stays case-insensitive.
**Why:** Joel asked for it on Dec 6 so his custom names look like the built-in ones, which already use title case. An exercise name isn't a proper noun in a sentence, but as a label in the app title case is a normal style choice. Joel chose on Dec 7 to keep small words lowercase ("Keep small words lower"), which is normal title case. Other words can't be made to start with a small letter. No training research bears on this; it's about looks.

## 2026-12-06: Choose how long the screen stays on (39a)

**Decision:** Add follow-up fix 39a, built before task 41. Settings' "Keep screen on" becomes a choice of Off, During workout, or 2, 5 or 10 minutes after the last tap. A timed choice lets the phone's own Auto-Lock take over that long after the last tap, and any tap starts the count again. It is a new core setting, `core.screenAwake`, defaulting to Off like today's checkbox. A phone or backup that had the old checkbox on reads as During workout, so nobody's behavior changes until they pick something else. No data schema change, since settings are plain key and value pairs.
**Why:** Joel asked for it on Dec 6 after task 39 merged, from a builder's draft he pasted. Checking the draft against `main` found the old setting is an on/off switch that starts off, so the default stays Off (the draft had During workout) and the old value carries over. Once the app lets go of the screen, iOS's own Auto-Lock still has to run out, so the iPhone check expects the screen to dim at about the chosen time plus Auto-Lock, not at the chosen time. No training research bears on this; it's a convenience setting.

## 2026-12-06: Session and week summary cards (37g)

**Decision:** Add task 37g, in milestone 9 after 37f, before 38. A session card at the top of a finished workout's detail screen (duration, exercise and working set counts, Hard sets, Total volume, hard sets by muscle) and a week card at the top of History's Workouts view (this week's Hard sets and Total volume beside last week's, workout count and time, a bar per muscle). Weeks follow the Week starts on setting. Working sets only. Hard sets are working sets at RIR 3 or less (no RIR means not hard), counted toward the exercise's main muscle. Volume is load × reps in lb, using the each-side and one-side rule already in the data model. Built inside the History plugin, with one new core slot (`workoutDetail.summary`); no data change, no settings.
**Why:** Joel asked for a session card and a week card that track totals and approved the mockups on Dec 6. Growth research counts hard sets per muscle per week (Schoenfeld and colleagues 2017; closer to failure helps, Robinson and colleagues 2024), so Hard sets leads and the muscle bars sit on the week card. The RIR 3 cut-off is a common convention, not a research line, and the task says so. A separate plugin can't put a card on History's screen, so History holds both.


**Decision:** Add follow-up fix 33c, built in milestone 9 right after 37d and before 37e. Every sheet renders into `document.body` through a portal, so its dimmed backdrop covers the whole screen, including the workout header, rest bar and tab bar. The page behind stops scrolling while a sheet is open, and the Workout and exercise card menus get a Cancel button. No data or plugin API change.
**Why:** Joel's iPhone screenshot while checking 37d showed the Workout menu with the header and rest bar undimmed and the tab bar covering its buttons. The sheet is drawn inside the workout header, which fix 33b made sticky with `z-index: 10`, inside the scrolling `.app-main`; on iPhone Safari the overlay then stays with the scrolling area instead of covering the screen. The other sheets also sit inside `.app-main`; confirms already render outside it. Reviewer lesson: a change that adds a sticky or layered element should include an iPhone check of any sheet opened from inside it.

## 2026-12-05: Save exercises in the order done (37f)

**Decision:** Add task 37f, in milestone 9 after 37e, before 38. Finishing a workout (the Finish button or the 12-hour dialog) rewrites its exercises' saved order to the order they were done, by the time each one's first set was logged; exercises with no sets follow in planned order. Nothing changes during the workout, and past workouts keep their order. "Save changes to this routine?" still compares against the planned order as it stands at Finish, so a deliberate Move up or Move down still asks and an order forced by equipment doesn't; Save gives the routine the planned order. No new UI and no migration.
**Why:** Joel asked for it to be written as a task on Dec 5, from a builder's draft he pasted. The draft had the routine question ignore order; Joel chose to keep deliberate reorders asking instead. Checking `main` found that saving to the routine happens after the finish and copies the workout's order then, so the task keeps the planned order for that save. Research on exercise order (Simão and colleagues, 2012) finds later exercises usually get fewer reps, so the true order helps read the numbers.

## 2026-12-05: Swipe from the left edge to go back (37e)

**Decision:** Add task 37e, in milestone 9 after 37c and 37d, before 38. On any screen that isn't a tab's first screen, a swipe in from the left edge goes back, doing exactly what that screen's Back link does. It is built once in the app shell. It starts only within 20 px of the edge and goes back only when the finger lifts after at least 80 px to the right with little up-or-down movement (defaults, not research findings). It ignores text fields and open sheets, and won't fire a second back if the browser already went back. Settings and plugin screens opened from More get the Back link they lack today. No sliding animation.
**Why:** Joel asked for it to be written as a task on Dec 5, from a builder's draft he pasted. Apple's own iPhone apps go back with a left-edge swipe on screens below the top level, and an installed web app doesn't get it for free. Checking the draft against `main` found that Back links follow different rules per screen (previous screen, or always Routines or More) and that Settings and plugin screens had no Back link; the task follows each screen's rule and adds the missing links.

## 2026-12-05: Milestone 8 review (exercise library)

**Decision:** PASS WITH FOLLOW-UPS (37b). Tag `m8`.
**What it built:** task 36a lets an exercise say whether the weight is each side (one dumbbell, stack or side) and whether reps count per side. Built-ins come preset, the labels on the logging screen change words only, and workout detail, History and the CSV show it. This was the app's first data schema change (version 2), with a frozen version 1 backup so older backups and undo copies still restore. Task 37 added the Library under More: search and filters, custom exercises with both loading choices, read-only built-ins that can be archived, and "Create custom exercise" at the bottom of the picker.
**Why:** all checks, CI and deploy pass, the tests cover every "Done when", the plugin boundaries hold, and Joel's iPhone checks passed. The fixes left are small and don't risk data.
**Follow-up 37b:** (1) the exercise page's History link never shows, because the History plugin has no per-exercise screen; task 35 never asked for one and task 37 assumed it. The plugin gets one. (2) Joel asked to block saving a duplicate exercise name, not just warn. (3) Joel: Hip Thrust (Dumbbell) reads the weight as the total (one dumbbell on the hips), not each.
**Plan changes:** none beyond 37b. Reviewer lesson: when a task links to another task's screen, check the other task actually builds it.
**Tag:** `m8`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-05: Guiding principles

**Decision:** Add a Guiding principles section to `PLAN.md` (and a pointer in `CLAUDE.md`) with Joel's two principles, quoted: "Research based features should be a guiding principle of the project" and "clean and simple is another guiding principle", the second mostly for the interface. They apply to every later feature and UI decision.
**Why:** Joel stated both on Dec 5 while discussing the warm-up rest timer.

## 2026-12-05: Rest after warm-up sets (37d)

**Decision:** Add task 37d, in milestone 9 after 37c and before 38. A new rest timer setting, "Rest after warm-up sets": Same as working sets (default), 0:30, 0:45, 1:00 or Off. It applies after every warm-up set; the app doesn't try to spot the last warm-up, since it can't know the next set and +15 s covers a heavy one. Working sets keep their per-exercise rest. All in the rest timer plugin, using the set's kind from `set.logged`; no core, plugin API or data change.
**Why:** Joel's idea (Dec 5): light warm-ups don't need a full rest; he suggested 30 to 45 seconds. The default changes nothing, so anyone can ignore it ("clean and simple"). A literature search on Dec 5 found no study comparing rest lengths after warm-up sets (warm-up studies vary set count and load, not rest), so the help text says the choice is a sensible default, not a research finding.

## 2026-12-05: Done button on exercise cards (37c)

**Decision:** Add task 37c, first in milestone 9 (after milestone 8's follow-up 37b, before task 38). Each open card on the Log screen gets a "Done" button that folds it to one row with its working sets and moves it below the open cards, so the next exercise is at the top. Tapping a folded card reopens it. Done is display only: the saved exercise order never changes, so it doesn't set off "Save changes to this routine?". It is kept in a new core setting, `core.doneExercises`, so it survives a reload mid-workout and needs no schema change; it is cleared on Finish or Discard.
**Why:** Joel's idea (Dec 5): a finished exercise sits in the way of the next one. Numbered 37c rather than renumbering tasks 38 to 41. Joel asked for it to be written as a task on Dec 5.

## 2026-12-05: Milestone 7 third review (calendar)

**Decision:** PASS. Tag `m7`.
**What changed since the second review:** fix 36c made the tab bar take its icons from the app's one icon list, so the Calendar tab shows a calendar page and History a clock, with a test so a new icon can't be missed again. Fix 36d stopped the app tests failing at random after a test file ends.
**Why:** all checks, CI and deploy pass, 15 full test runs in a row came back clean, the calendar imports only what a plugin may, and Joel confirmed on his iPhone that both tabs now show their own icons. The grid already fit the width in light and dark mode at the second review.
**Plan changes:** none.
**Tag:** `m7`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-04: Milestone 7 second review (calendar)

**Decision:** CHANGES NEEDED (36c, 36d). No tag yet; milestone 7 is reviewed a third time after both merge.
**What changed since the first review:** fix 36b gave the calendar its own copies of the date labels and refresh helper, tightened the lint rule so a plugin can't import another plugin's files, and added calendar and clock icons for the Calendar and History tabs.
**Why:** 36b's code is right and every check passes, and Joel's iPhone shows the month grid fitting the width in light and dark mode. But on the phone both tabs still show the three "more" dots. The tab bar keeps its own short list of allowed icons and turns any other name into the dots; 36b's instructions didn't name that file, so the new icons were drawn but never chosen. A failed iPhone check means changes are needed.
**Follow-up 36c:** let the tab bar use every icon the app has, taken from one list in the icon file, with a test so a new icon can't be missed again.
**Follow-up 36d:** some app tests fail at random, about one run in six, with "window is not defined" after a test file ends. It turned CI red twice today. It only affects tests, not the app or Joel's data, but it makes a red CI mean nothing, so it's fixed before the re-review.
**Plan changes:** none. Reviewer lesson: when a fix adds a new name (an icon, a route, a setting), its row should name every file that checks names against a list.

## 2026-12-04: Milestone 7 review (calendar)

**Decision:** CHANGES NEEDED (36b). No tag yet; milestone 7 is reviewed again after 36b merges.
**What it built:** a built-in Calendar plugin (task 36) with a Calendar tab: a month grid that starts the week on Sunday or Monday as Settings says, today outlined, a dot on each day with a finished workout, month arrows and a sideways swipe, "N workouts this month" under the grid, and a tap on a day that lists its workouts and links each to its detail.
**Why:** the calendar works. All checks, CI and deploy pass, its tests cover both week starts, leap Februaries, a day with two workouts and refreshing after a workout is finished, edited, deleted or restored, and the reviewer's own throwaway test checked every month from 1990 to 2100 under both week starts. But the calendar borrows two of the History plugin's files (its date labels and its refresh hook). The plan says a plugin may use only the plugin API, the shared UI kit and its own folder, so that changing or turning off one plugin can never break another. The review guide counts a plugin boundary break as CHANGES NEEDED, however small the fix. The lint rule that should have caught it only blocks imports that leave the plugins folder, not ones that reach into a sibling plugin.
**Follow-up 36b:** give the calendar its own copies of the two helpers, tighten the lint rule so a plugin can't import another plugin's files, and, while there, give the Calendar and History tabs their own icons (both reuse the Log icon today). No behavior or data changes.
**Noted, not fixed:** the range since `m6` also holds fix 34a and task 36a. 34a's new delete capability asks for confirmation in the core and has its CHANGELOG line; 36a belongs to milestone 8 and is reviewed there. The iPhone check (the grid fits the width) waits for the re-review. No MANUAL section depends on milestone 7, so the manual is unchanged.
**Plan changes:** none.

## 2026-12-04: Swipe to delete in History (added to fix 34a)

**Decision:** fix 34a now also lets Joel swipe a workout left in History's Workouts list and tap a red Delete button. Edit, then Delete workout stays. To keep plugins from writing core records, the History plugin gets a new built-in-only capability, `deleteWorkout`, whose one method `ctx.workouts.requestDelete(id)` asks the core. The core shows its own "Delete this workout?" confirmation and deletes through the workout service. It's an added optional field, so the plugin API stays version 1. 34a now has its own task file.
**Why:** Joel found deleting slow (open, Edit, scroll to the bottom) and asked for a swipe or long press. A left swipe is how iPhone Mail and Messages delete, so it needs no explaining. A long press is easy to miss, and Safari uses it for its own link menu. Joel chose the swipe and asked for it in 34a (Dec 4). A capability like `backup` was used, not a plain plugin write, so the rule that plugins only read core data still holds and a plugin can't delete without the user's yes.

## 2026-12-04: Milestone 6 review (history and editing)

**Decision:** PASS WITH FOLLOW-UPS (34a). Tag `m6`.
**What it built:** a workout detail screen at `#/workout/:id` (task 34) that shows any workout's date, time, duration, notes, exercises and sets, with an Edit mode that reuses the logging card, set sheet and picker to change sets, add, move and remove exercises, rename, add notes, move the start date and time, and delete the workout after a confirm. The workout service gained `editWorkout` and `deleteWorkout`. The built-in History plugin (task 35) adds a History tab with a Workouts view (newest first, grouped by month, with duration, exercise and set counts) and an Exercises view (each exercise with history, its past sessions newest first, 20 at a time).
**Why:** all checks, CI and deploy pass, both tasks meet their "Done when", nothing crosses a plugin boundary and no stored data shape changed. Edits happen in one transaction and announce `workout.edited` or `workout.deleted` only after they're saved, and moving a workout's start keeps its length and puts it on the right day in its own time zone. The reviewer's own throwaway test on the real Dexie database showed edit, move, rename and delete working end to end, with an archived exercise still shown by name. Joel's iPhone check passed: a changed weight showed up in History, and the Exercises list loaded within a second.
**Follow-up 34a (from Joel's screenshots):** Back on a workout always goes to the Log tab, even when the workout was opened from History; the Edit or Done button sits right under the date line with no space before the first card; and an exercise with no sets shows as an empty box. All small, and none touch data.
**Noted, not fixed:** the History Exercises list checks each library exercise for history one at a time, and an exercise with only warm-up sets won't appear there. The milestone 1 note about adding a direct workout-exercise lookup still stands; neither matters at today's data size. Light mode screenshots weren't taken; the History styles use only the app's theme colors. No MANUAL section depends on milestone 6, so the manual is unchanged.
**Plan changes:** none.
**Tag:** `m6`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-03: Each-side weights and one-side reps (36a)

**Decision:** Add task 36a in milestone 8, before task 37. Each exercise gets two optional settings: `weightMeans` (`total`, or `each` for one dumbbell, cable stack or machine side) and `sides` (`bilateral`, or `unilateral` for one side at a time with reps per side). Built-ins come preset; custom exercises set them once in the library (task 37). At the gym the only change is the field labels, `Weight (lb each)` and `Reps (each side)`; logged sets and "Last time" keep their plain numbers. Workout detail and history read `50 each × 8` or `50 × 8 each side`. The CSV gains `weight_means` and `sides` columns. Stored set values never change. `DATA_SCHEMA_VERSION` goes to 2, the app's first schema bump, with a frozen version 1 fixture; no records need converting because absent means the default.
**Why:** Joel asked how the app handles unilateral and bilateral loading (Dec 3). It didn't: the weight box held whatever he typed, which would skew later totals and charts that mix barbell and dumbbell work. He wants the gym side "clean, crisp, and minimal", so the settings belong to the exercise, not the set, and nothing new is tapped while logging. One-Arm Row (Dumbbell) is preset as one side at a time but not "each", because one dumbbell is already the working side's load. Numbered 36a rather than renumbering tasks 37 to 41. Joel approved writing it up on Dec 3.

## 2026-12-03: Milestone 5 second review (rest timer)

**Decision:** PASS. Tag `m5`.
**What changed since the first review:** fix 33a (PR #56) wires the phone's "shown" and "hidden" signals into the app's `app.visible` and `app.hidden` events and teaches the rest timer that a late tick after the phone wakes means the rest ended while away, so it shows "Rest ended … ago" with no beep. Fix 33b (PR #57) makes the workout's top bar stay at the top as you scroll and puts the rest bar inside it as a second row, so it no longer covers Add exercise.
**Why:** checks, CI and deploy pass, the new tests cover the exact case that failed on the phone (iOS running the late timer before the "shown" signal), nothing crosses a plugin boundary, and Joel's three iPhone checks now pass.
**iPhone checks:** pass (Joel, Dec 3): lock past the rest time shows "Rest ended … ago" with no "Rest over" flash; Add exercise stays visible and the bar stays at the top while scrolling; two beeps with the app open.
**Still noted, not fixed:** in a workout started from a routine, picking "Default" in an exercise's rest menu still gives the routine's rest (see the first review). No MANUAL section depends on milestone 5, so the manual is unchanged.
**Plan changes:** none.
**Tag:** `m5`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-03: Milestone 5 review (rest timer)

**Decision:** CHANGES NEEDED (33a, 33b). No `m5` tag yet; milestone 5 is reviewed again after both fixes merge.
**What it built:** a rest time picker (Default, then 0:30 to 5:00) in each exercise's menu and in the routine editor (task 32), and the built-in Rest timer plugin (task 33): a countdown after each logged set with −15 s, +15 s and Skip, a chime and "Rest over" at zero, "Rest ended … ago" on return, clearing on finish, discard and restore, and two settings with the iPhone note. A separate fix outside the table (PR #54) made the chime two louder beeps and wakes iPhone audio again on each tap, after Joel heard no sound.
**Why:** the code meets every "Done when" and all checks pass, and the reviewer's own throwaway test on the real Dexie database showed the timer keeping the right time through a reload and clearing on finish, discard and restore. But two of Joel's five iPhone checks failed, and REVIEW.md counts a failed iPhone check as CHANGES NEEDED. (1) After locking the phone past the rest time, the bar flashed "Rest over" and disappeared instead of saying "Rest ended … ago". Nothing in the app turns the browser's visibility changes into the `app.visible` and `app.hidden` events (a gap in the plan: no task was given that wiring), and when the phone wakes, iOS runs the timer's late tick before anything else, which looks like reaching zero on screen. The plugin's tests sent `app.visible` by hand, so they couldn't catch it. Fix 33a wires the events and treats a late tick as "ended while away". (2) The bar sat fixed above the tab bar and covered Add exercise. The task asked for a sticky bar in the workout header; fix 33b moves it there.
**iPhone checks:** chime (two beeps with the app open, and again after lock, unlock and a tap), the right time after a force-close, and the settings note pass (Joel, Dec 3). Lock test and bar placement fail.
**Noted, not fixed:** a workout started from a routine copies each item's rest into the workout, so the exercise menu shows the routine's rest as a choice, and picking "Default" there still gives the routine's rest rather than the general default. That follows the rest order (workout exercise, routine item, default) but the word "Default" can mislead. No MANUAL section depends on milestone 5, so the manual is unchanged.
**Plan changes:** the `app.visible` and `app.hidden` events now have an owner (fix 33a), which task 39 (keep screen on) also needs.

## 2026-12-02: Milestone 4 review (routines)

**Decision:** PASS WITH FOLLOW-UPS (29b). Tag `m4`.
**What it built:** the routine service with ordering, targets, archive and duplicate (task 28); the Routines tab and routine editor (task 29, laid out for the phone by fix 29a); starting a workout from a routine on the Routines tab or the Log tab, with each exercise's target and set progress on its card (task 30); and "Save changes to this routine?" after finishing a routine workout whose exercise list changed (task 31). Fix 29a also made the RIR chip row fit the card and changed "Last time" to read `RIR 2` instead of `@2`.
**Why:** checks, CI and deploy pass and every "Done when" is met. Starting from a routine copies it in one transaction, and the routine changes only when Joel taps "Save to routine"; kept exercises keep their targets and rest. The routine tests use the in-memory repository, so the reviewer ran the whole routine flow on the real Dexie database in a throwaway test (not committed), and it passed. The one follow-up doesn't touch data: four styling items Joel spotted on his iPhone while the milestone was being built, which he chose to fix together after the review (29b): the Routines tab list, a stray bullet on the Log tab, the workout top bar's uneven Finish button and the "Back to routines" link.
**iPhone checks:** pass (Joel, Dec 3, with light and dark screenshots). Keep routine as is left Push Day unchanged; Save to routine put in the new list; the editor fits the screen in both modes; the RIR row fits the card and "Last time" says `RIR`. An exercise added during the workout (Bench Press (Smith Machine)) joined the routine with empty Sets, Reps and Rest boxes, which is what task 31 asks for: new exercises get no targets until Joel fills them in.
**Noted, not fixed:** finishing an old workout through the 12-hour question doesn't ask "Save changes to this routine?"; only the Finish button does. Rare, and nothing is lost (the workout is saved; the routine just stays as it was). No MANUAL section depends on milestone 4, so the manual is unchanged.
**Plan changes:** none.
**Tag:** `m4`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-02: Routine editor layout fix (29a)

**Decision:** Add follow-up 29a, a styling fix for the routine editor, as the next task to build (follow-ups come before task 31).
**Why:** On Joel's iPhone the editor had no styles of its own: each exercise's Sets, Reps and Rest (sec) boxes ran past the right edge so the page scrolled sideways, Move up and Move down wrapped onto two lines, and the list kept its bullets. Saved routines were fine. Joel also asked to add two logging screen items to the same fix: the RIR chip row was wider than the exercise card (the `–` chip stuck out), and the "Last time" line now writes `RIR 2` instead of `@2`, because most lifting apps use `@` for RPE and our logged sets already say `RIR`. The milestone 4 review now checks that this screen fits a 320 px wide screen in light and dark mode.

## 2026-12-02: Milestone 3 review (plugin host and backup)

**Decision:** PASS WITH FOLLOW-UPS (23a, 24a). Tag `m3`.
**What it built:** the plugin API (version 1), the plugin host with statuses, data migrations and error isolation, UI extension points and the Settings screen, the core backup (snapshot, migrate, restore with undo), the Backup & export plugin with JSON backup, restore and CSV export, the backup reminder banner, and the request to keep data from being cleared.
**Why:** checks, CI and deploy pass and every "Done when" is met. Restore follows section 6.3's steps, and the reviewer's own Dexie test showed notes, rest overrides and an unfinished workout survive a round trip while bad files change nothing. On Joel's iPhone, backup, restore, undo button and CSV all work. The two follow-ups don't risk data: the kept test fixture should cover every optional field (24a), and Settings, More and the file picker need styling (23a), found from screenshots as the milestone 2 lesson asked.
**Notes:** the backup plugin keeps its own last-backup time (set only when the file was actually shared or saved) alongside the core `lastBackupAt` (set when the file is made); the banner uses the plugin's. Settings shows "Keep screen on during workouts", which does nothing until task 39. The reminder banner couldn't be seen on the phone because Joel's last backup is under 7 days old; tests cover it.

## 2026-12-02: Logging screen layout fix (2a)

**Decision:** Add follow-up 2a, a styling fix for the active workout screen, as the next task to build.
**Why:** On Joel's iPhone the screen's parts had class names but no CSS: set 1 at 10 × 5 read "110 × 5", the list added its own "1." numbering, "5RIR 4" had no gap, the weight and reps boxes had no labels, and the exercise menu and "First time" line sat on lines of their own. Saved data and CSV export were fine. The milestone 2 review checked code and tests, not how the screen looks, so it missed this; later reviews should look at a screenshot of each new screen.

## 2026-12-01: Milestone 2 review (first logging screen)

**Built:** `useCore()`, `useQuery` and the exercise picker with word search, filters and recent exercises first (task 14); the start screen and active workout with header, elapsed time and exercise cards (task 15); the entry row with weight and reps steppers, RIR chips, warm-up chip and prefill (task 16); the set edit sheet and the card menu for swap, move and remove (task 17); finish, discard, the empty-workout path, the 12-hour prompt and the update notice hidden during a workout (task 18); `historyService.lastPerformance` and the "Last time" line (task 19).
**Verdict:** PASS WITH FOLLOW-UPS (reviewed on Opus 5.5). All checks, CI and the deploy pass, and every task's "Done when" is met. Each set is saved the moment "Log set" is tapped. Because milestone 1's bug hid behind tests that used only the in-memory repository, and all 34 new tests do the same, the reviewer ran the whole log screen on the real Dexie repository in a throwaway test (not committed); everything worked. Two small fixes, neither a risk to saved data: the 12-hour "Finish" writes the workout from the screen instead of through the workout service (18a, which also adds a lasting Dexie test of the screen), and "Log set" can save a set twice on a quick double tap (16a). iPhone checks pass (Joel, Dec 1): added exercises and logged sets survive a force-close, weight gets a decimal pad and reps a number pad, and nothing zooms in.
**Noted, not fixed:** if storage can't open at startup (for example, private browsing), `main.tsx` leaves a blank screen with no message; worth a look in milestone 9. A workout with only warm-ups for an exercise shows "First time" on the next visit.
**Plan changes:** none.
**Tag:** `m2`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-01: Milestone 1 second review (core data layer)

**Fixed:** follow-up 13a (PR #19). The Dexie repository's `transaction` now hands Dexie an `async` wrapper, so the transaction stays open across the services' own awaits, even ones that do no database work. A new test in `src/integration/` runs a whole workout on the real Dexie repository with fake-indexeddb, plus a discard and a failed write.
**Verdict:** PASS (reviewed on Opus 5.5). All checks, CI and the deploy pass. The reviewer also ran throwaway checks (not committed): every repository call in a service write now runs inside the transaction; a write that fails partway through `addExercise` undoes the renumbering already done and fires no event; `editSet` keeps `createdAt`. Nothing is left to fix.
**Plan changes:** architecture section 3.3 lists `src/integration/` as the place for tests that need both the core and the Dexie repository. Lint has no rule for it, so it must hold only `*.test.ts` files.
**Tag:** `m1`, made by Joel as a GitHub release on `main` after this review merges.

## 2026-12-01: Milestone 1 review (core data layer)

**Built:** the data types, ids, time, unit and validation helpers (task 7); the repository interface, its reusable contract tests and the Dexie implementation on database `workout-logger` (task 8); the typed event bus (task 9); the settings service (task 10); the web platform service (task 11); about 100 built-in exercises with idempotent seeding (task 12); the exercise and workout services and `createCore` (task 13).
**Verdict:** CHANGES NEEDED (reviewed on Opus 5.5). All checks, CI and the greps pass, the types match section 4.2 and every task's "Done when" is met on its own terms. But the review ran the workout service on the real Dexie repository (with fake-indexeddb, in a throwaway test that was not committed), and six of its write methods, including `addExercise` and `logSet`, throw Dexie's `PrematureCommitError`. The cause: awaiting an async helper that does no database work inside a transaction makes Dexie lose the transaction, so later writes run outside it. Those writes are still saved, the call reports failure, and no event fires, so a multi-step change is no longer all-or-nothing. The service tests use only the in-memory test repository, so they could not catch it. Task 14 is the first to run the services on Dexie and would hit it at once, so follow-up 13a comes first. Not yet confirmed in Safari on the phone; the same Dexie code runs there, so it is treated as real.
**Also checked:** `editSet` never changes `createdAt`, as the CSV `logged_at` decision requires.
**Plan changes:** task 34's file notes that looking up a workout exercise scans every finished workout, and suggests a repository lookup by id when editing old workouts. STATUS.md's two `m0` lines are now one.
**Tag:** none. Milestone 1 is reviewed again after 13a merges.

## 2026-11-30: CSV gets logged_at and time_zone

**Decision:** The sets CSV (task 26, section 6.5) adds `logged_at` (the set's `createdAt`, its original log time) after `completed_at`, and `time_zone` (the workout's IANA zone) after `workout_start`. `editSet` must never change `createdAt`. No stored data changes.
**Why:** Joel wants to join the CSV to a heart rate time series in R or Python to infer rest periods. `completed_at` can be edited later, so it isn't a reliable record of when a set happened. The JSON backup already keeps every field. A "start set" button for exact rest periods stays a possible later plugin, not version 1. Joel approved this on Nov 30.

## 2026-11-30: Milestone 0 review (scaffolding, CI and deploy)

**Built:** Vite + Preact 11 + TypeScript (strict) project with `base: '/workout-logger/'` (task 1); ESLint import-boundary and network-ban rules, shown failing on a planted plugin import in PR #2 (task 2); CI on every pull request and push (task 3); GitHub Pages deploy from `main` only, publishing `dist` (task 4); PWA manifest, icons, Apple meta tags and a service worker with an "Update ready: Reload" notice that never reloads on its own (task 5); hash router, bottom nav and the shared UI kit with light and dark themes, 16 px inputs and safe-area padding (task 6).
**Verdict:** PASS WITH FOLLOW-UPS (reviewed on Opus 5.5). `npm ci`, `npm run check` (8 tests) and `npm run build` pass; CI and the Pages deploy were green on the last merge; boundary, `any`/skip, network and personal-data checks found nothing. iPhone checks pass (Joel, Nov 30: "The iphone version works nicely"). The first airplane-mode test failed because the app had not yet been opened once from the home screen icon while online; on iOS the home screen app has its own storage apart from Safari. After that open, it loads offline. The code check found the service worker set up correctly. Not a full PASS because the LICENSE still has a TODO for the owner's name, and the update notice is not yet hidden during a workout (that needs the workout screen).
**Plan changes:** task 18 now also hides the update notice during a workout (docs/tasks/18); architecture section 2 lists Preact 11, the TypeScript 6.0 pin and `workbox-window`.
**Tag:** the review session could not push tags (GitHub refused it), so `m0` was not pushed. It belongs on commit 063f1eb, the review commit.

## 2026-11-30: TypeScript pinned to 6.0

**Decision:** Keep TypeScript at `~6.0` (6.0.x) rather than 7.
**Why:** Task 1 installed TypeScript 7, the new native compiler. In task 2, `typescript-eslint` 8.74 refused to run on it ("does not support TS 7.0"), so lint, which enforces the plugin boundaries, could not run. Joel approved the downgrade. 6.0 does everything this app needs.
**Revisit:** at a later milestone review, check whether `typescript-eslint` and Vitest support TypeScript 7; if so, a follow-up task can move up.

## 2026-11-29: Owner's manual and this history

**Decision:** Keep `docs/MANUAL.md` (a plain-English how-to) and this file in the repo. Reviews update both.
**Why:** Joel is new to app design and project management and wants a guide and a record that survive without any one chat.

## 2026-11-29: Layout that keeps reading costs down

**Decision:** Short `CLAUDE.md`; PLAN.md as an overview linking to separate design docs; one file per build task listing exactly what to read; `.claude/settings.json` blocks reading `node_modules`, `dist`, `coverage`, `package-lock.json` and the exercise list; a fresh session per task; milestone reviews read only the changes since the last milestone tag; the final gate samples code by risk.
**Why:** Every file a session reads costs money. Most tasks need a small, known set of files.
**Note:** `docs/HISTORY.md` is not blocked, because reviews must edit it. Builders are told not to read it.

## 2026-11-29: Works from the desktop app or VS Code

**Decision:** Everything the work needs (plan, status, review rules, saved commands) lives in the repo.
**Why:** So Joel can carry on in the Claude desktop app or VS Code if access is lost to Claude Duet.

## 2026-11-29: Final gate on the Fable model

**Decision:** Before version 1.0.0, `/final-gate` runs on the Fable model for an independent last review.
**Why:** Joel wants a stronger model to sign off before relying on the app for a training history. Using it only once keeps cost down.

## 2026-11-29: Build plan written

**Decision:** 10 milestones (0 to 9), 41 tasks. Backup and export land in milestone 3, right after the data layer and first logging screen.
**Why:** iOS can clear a web app's storage, so backups have to exist before real workouts pile up.

## 2026-11-29: Version 1 additions

**Decision:** Version 1 also includes: last time's numbers while logging, custom exercises, each set saved the moment it's logged, an in-progress workout that survives closing the app, editing past workouts, and a "last backup was N days ago" nudge with a request for persistent storage.
**Why:** Joel adopted these from the design review as things a daily logger needs.

## 2026-11-29: Restore replaces everything

**Decision:** Restoring a JSON backup replaces all data, after a clear confirmation, with a one-step undo.
**Why:** Joel's choice. Simple and predictable, with no half-merged data.

## 2026-11-29: Pounds only for now

**Decision:** The app shows and enters pounds. Each set stores its unit, so kilograms can be added later without changing old data.
**Why:** Joel trains in pounds and wants the kilogram option kept open.

## 2026-11-29: Preact and TypeScript

**Decision:** Preact with TypeScript, built with Vite.
**Why:** Small and fast on a phone, familiar React-style code that build sessions write well, and types that catch mistakes between the core and plugins. Joel already knows some TypeScript.

## 2026-11-29: Storage on the phone through one layer

**Decision:** IndexedDB through Dexie, used only behind one repository interface. Database name `workout-logger`, since all of Joel's GitHub Pages sites share one browser origin.
**Why:** Keeps data on the phone and lets a later native app swap the storage without touching the rest.

## 2026-11-29: Plugin system

**Decision:** A small core (exercises, routines, workouts, sets). Rest timer, history, calendar and backup are built-in plugins on the same versioned hooks Joel's later add-ons will use. Plugins are compiled in, never downloaded.
**Why:** New features, like progress charts, can be added later without breaking existing ones.

## 2026-11-29: Routines

**Decision:** Free logging is the main mode. Saved named routines can be started and changed on the fly; at the end the app asks "Save changes to this routine?" and changes it only on yes.
**Why:** Joel's design.

## 2026-11-29: Exercise library

**Decision:** Write our own list of about 100 exercises rather than copy an outside one.
**Why:** No outside license to track.

## 2026-11-29: A web app first, native later

**Decision:** A Progressive Web App on GitHub Pages from a public repo, with no workout data ever in the repo. A native iPhone app later through Capacitor.
**Why:** Free, quick to start, and runs on the phone. The known limit: an iPhone web app can't alert when the rest timer ends while the phone is locked; the native app fixes that.

## 2026-11-29: How the work is split

**Decision:** A planner designs and reviews; cheaper build sessions do one task each from the plan; reviews happen at each milestone.
**Why:** Keeps cost down while keeping quality checks at the points that matter.

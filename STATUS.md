# Status

Builders: change only your task's row, inside your pull request. On `main` a row reads `todo`, `done` (its pull request is merged) or `blocked` (say why in the PR column). A task can start when every task in its "Depends on" is `done`.

| # | Task | M | Depends on | Status | PR |
|---|---|---|---|---|---|
| 1 | [Project scaffold](docs/tasks/01-project-scaffold.md) | 0 | nothing | done | #1 |
| 2 | [Lint rules for import boundaries](docs/tasks/02-lint-rules-for-import-boundaries.md) | 0 | 1 | done | #2 |
| 3 | [CI workflow](docs/tasks/03-ci-workflow.md) | 0 | 1, 2 | done | #3 |
| 4 | [Deploy to GitHub Pages](docs/tasks/04-deploy-to-github-pages.md) | 0 | 3 | done | #4 |
| 5 | [PWA manifest, icons and offline](docs/tasks/05-pwa-manifest-icons-and-offline.md) | 0 | 4 | done | #5 |
| 6 | [App shell and shared UI kit](docs/tasks/06-app-shell-and-shared-ui.md) | 0 | 5 | done | #6 |
| 7 | [Data model and helpers](docs/tasks/07-data-model-and-helpers.md) | 1 | 1 | done | #10 |
| 8 | [Repository interface and Dexie implementation](docs/tasks/08-repository-interface-and-dexie-implementation.md) | 1 | 7 | done | #11 |
| 9 | [Core event bus](docs/tasks/09-core-event-bus.md) | 1 | 7 | done | #13 |
| 10 | [Settings service](docs/tasks/10-settings-service.md) | 1 | 8 | done | #14 |
| 11 | [Platform service (web)](docs/tasks/11-platform-service-web.md) | 1 | 7 | done | #15 |
| 12 | [Built-in exercise library and seeding](docs/tasks/12-built-in-exercise-library-and.md) | 1 | 8 | done | #16 |
| 13 | [Exercise and workout services](docs/tasks/13-exercise-and-workout-services.md) | 1 | 8, 9, 10, 12 | done | #17 |
| 14 | [Core context, useQuery and exercise picker](docs/tasks/14-core-context-usequery-and-exercise.md) | 2 | 6, 13 | done | #21 |
| 15 | [Active workout screen: start and add exercises](docs/tasks/15-active-workout-screen-start-and.md) | 2 | 14 | done | #22 |
| 16 | [Set entry and logging](docs/tasks/16-set-entry-and-logging.md) | 2 | 15 | done | #23 |
| 17 | [Edit and delete sets; reorder, swap and remove exercises](docs/tasks/17-edit-and-delete-sets-reorder.md) | 2 | 16 | done | #24 |
| 18 | [Finish, discard and resume](docs/tasks/18-finish-discard-and-resume.md) | 2 | 17 | done | #25 |
| 19 | [Last time's numbers](docs/tasks/19-last-times-numbers.md) | 2 | 16 | done | #26 |
| 20 | [Plugin API types](docs/tasks/20-plugin-api-types.md) | 3 | 9, 13 | done | #30 |
| 21 | [History query implementation](docs/tasks/21-history-query-implementation.md) | 3 | 19, 20 | done | #31 |
| 22 | [Plugin host](docs/tasks/22-plugin-host.md) | 3 | 10, 11, 20, 21 | done | #32 |
| 23 | [UI extension points and Settings screen](docs/tasks/23-ui-extension-points-and-settings.md) | 3 | 6, 22 | done | #33 |
| 24 | [Backup core: snapshot, migrate, restore](docs/tasks/24-backup-core-snapshot-migrate-restore.md) | 3 | 8, 10, 22 | done | #34 |
| 25 | [Backup plugin: JSON export and restore screen](docs/tasks/25-backup-plugin-json-export-and.md) | 3 | 23, 24 | done | #35 |
| 26 | [CSV export](docs/tasks/26-csv-export.md) | 3 | 25 | done | #36 |
| 27 | [Backup nudge and persistent storage](docs/tasks/27-backup-nudge-and-persistent-storage.md) | 3 | 25 | done | #37 |
| 28 | [Routine service](docs/tasks/28-routine-service.md) | 4 | 13 | done | #44 |
| 29 | [Routines screens](docs/tasks/29-routines-screens.md) | 4 | 14, 28 | done | #45 |
| 30 | [Start a workout from a routine](docs/tasks/30-start-a-workout-from-a.md) | 4 | 18, 29 | done | #46 |
| 31 | ["Save changes to this routine?"](docs/tasks/31-save-changes-to-this-routine.md) | 4 | 30 | done | #49 |
| 32 | [Rest time per exercise in the UI](docs/tasks/32-rest-time-per-exercise-in.md) | 5 | 17, 29 | done | #52 |
| 33 | [Rest timer plugin](docs/tasks/33-rest-timer-plugin.md) | 5 | 23, 32 | done | #53 |
| 34 | [Workout detail and editing (core)](docs/tasks/34-workout-detail-and-editing-core.md) | 6 | 17, 21, 23 | done | #59 |
| 35 | [History plugin](docs/tasks/35-history-plugin.md) | 6 | 21, 23, 34 | done | #60 |
| 36 | [Calendar plugin](docs/tasks/36-calendar-plugin.md) | 7 | 21, 23, 34 | done | #65 |
| 36a | [Each-side weights and one-side reps](docs/tasks/36a-each-side-weights-and-one-side-reps.md) | 8 | 12, 13, 17, 24, 26, 34, 35 | done | #66 |
| 37 | [Library screen and custom exercises](docs/tasks/37-library-screen-and-custom-exercises.md) | 8 | 14, 23, 36a | todo | |
| 38 | [Install hint and iOS fit and finish](docs/tasks/38-install-hint-and-ios-fit.md) | 9 | 6, 11 | todo | |
| 39 | [Keep screen on during workouts](docs/tasks/39-keep-screen-on-during-workouts.md) | 9 | 11, 18 | todo | |
| 40 | [Content Security Policy and privacy audit](docs/tasks/40-content-security-policy-and-privacy.md) | 9 | 25 | todo | |
| 41 | [User guide and version 1.0.0](docs/tasks/41-user-guide-and-version-1.md) | 9 | all earlier tasks | todo | |

## Milestone tags

A passed review adds `mN` here with the date.

- `m0` (2026-11-30): Milestone 0, scaffolding, CI and deploy. Review commit 063f1eb; Joel made the tag as a GitHub release ("Milestone 0") on 39cb6ff, the iPhone offline check commit that followed it.
- `m1` (2026-12-01): Milestone 1, core data layer. Passed on the second review, after follow-up 13a. Joel makes the tag as a GitHub release ("Milestone 1") on `main` once this review merges.
- `m2` (2026-12-01): Milestone 2, first logging screen. PASS WITH FOLLOW-UPS (16a, 18a). Joel makes the tag as a GitHub release ("Milestone 2") on `main` once this review merges.
- `m3` (2026-12-02): Milestone 3, plugin host and backup. PASS WITH FOLLOW-UPS (23a, 24a). Joel makes the tag as a GitHub release ("Milestone 3") on `main` once this review merges.
- `m4` (2026-12-02): Milestone 4, routines. PASS WITH FOLLOW-UPS (29b). Joel makes the tag as a GitHub release ("Milestone 4") on `main` once this review merges.
- `m5` (2026-12-03): Milestone 5, rest timer. Passed on the second review, after follow-ups 33a and 33b. Joel makes the tag as a GitHub release ("Milestone 5") on `main` once this review merges.
- `m6` (2026-12-04): Milestone 6, history and editing. PASS WITH FOLLOW-UPS (34a). Joel makes the tag as a GitHub release ("Milestone 6") on `main` once this review merges.

## Review log

Newest first. Each entry: date, review (milestone N or final gate), model used, verdict (PASS, PASS WITH FOLLOW-UPS, CHANGES NEEDED, or for the final gate PASS or FAIL), and up to 5 findings. Full detail goes in docs/HISTORY.md.

- 2026-12-04, Milestone 6, Opus 5.5, PASS WITH FOLLOW-UPS
  - `npm ci`, `npm run check` (334 tests) and `npm run build` pass; CI and deploy green on 20b2d25; boundary, network, `any`/skip and personal-data greps are clean; no new packages; lint config unchanged; no stored data shape changed.
  - `editWorkout` and `deleteWorkout` work on finished workouts only, in one transaction, and emit `workout.edited` or `workout.deleted` after the write; a new start time keeps the duration and recomputes `localDate` in the workout's own time zone; set, exercise and order changes on a finished workout emit `workout.edited`. Delete confirms and says the sets are lost.
  - The reviewer's own throwaway test on Dexie (fake-indexeddb) edited a set, moved the start across a day, renamed, archived the exercise (detail still showed its name), then deleted with its exercises and sets gone and one event each. It passed. The optional `getWorkoutExercise` lookup from the milestone 1 note was not added; fine at today's size.
  - History uses only its context, refreshes on finished, edited, deleted and restored, includes archived exercises and pages sessions 20 at a time. The Exercises list checks every library exercise for history one by one; Joel saw it load within a second.
  - iPhone checks pass (Joel, 2026-12-04, dark mode screenshots): an edited weight shows in History, both History views and the editor fit. Found: Back on a workout always goes to Log, the Edit or Done button has no space above or below it, and an exercise with no sets shows an empty box. Styling and navigation only. Follow-up 34a. Light mode not shown; History uses only theme colors.

- 2026-12-03, Milestone 5 (second review), Opus 5.5, PASS
  - `npm ci`, `npm run check` (315 tests) and `npm run build` pass; CI and deploy green on 6f1c598; boundary, network, `any`/skip and personal-data greps are clean; no new packages; lint config unchanged; no stored data shape changed.
  - Fix 33a (PR #56): new `src/core/visibility.ts` turns `platform.onVisibilityChange` into `app.visible` and `app.hidden`, started once in `main.tsx`; the timer remembers a trip away and treats a tick more than 1 s past the end as "ended while away" (no chime). Tests cover a late tick before the visible event, a single 40 s late tick, and an on-time chime after a short trip away.
  - Fix 33b (PR #57): the workout header is sticky at the top and wraps; the rest bar is a full-width second row inside it (the slot renders a fragment, so the bar is a direct child of the header). Styling only.
  - iPhone checks pass (Joel, 2026-12-03): after a lock past a 0:30 rest, "Rest ended … ago" shows with no "Rest over" flash; with a rest running, Add exercise is fully visible and the bar stays at the top while scrolling; two beeps with the app open.
  - The checks that passed in the first review (right time after a force-close, settings note, Task 32's picker and rest order) are unchanged by the fixes.

- 2026-12-03, Milestone 5, Opus 5.5, CHANGES NEEDED
  - `npm ci`, `npm run check` (310 tests) and `npm run build` pass; CI and deploy green on 6ddce2d; boundary, network, `any`/skip and personal-data greps are clean; no new packages; lint config unchanged; no stored data shape changed.
  - Timer state is `{ endsAt, durationSeconds, workoutId }` in plugin storage, time left is `endsAt - now`, the plugin uses only its context, and the iPhone note is under the chime setting. The reviewer's own throwaway test on the real host and Dexie (fake-indexeddb) showed the right time after a reload and the state cleared on finish, discard and restore. Task 32's picker and the rest order (workout exercise, routine item, default) are tested.
  - iPhone check failed (Joel, 2026-12-03): after locking past the rest time, the bar flashed "Rest over" and vanished instead of "Rest ended … ago". Cause: nothing emits `app.visible` or `app.hidden` (no task wires `platform.onVisibilityChange` to the event bus), and on return iOS runs the late 250 ms tick first, which counts as "zero while visible". The unit tests emit `app.visible` by hand, so they missed it. Follow-up 33a.
  - iPhone check failed: the rest bar is fixed above the tab bar and covers Add exercise at the bottom of the workout. Task 33 asked for a sticky bar in the workout header. Follow-up 33b.
  - Passed on the phone: two beeps at zero with the app open and again after a lock and a tap (chime fix PR #54, outside the table), the right time after a force-close, and the Rest timer settings with the iPhone note.

- 2026-12-02, Milestone 4, Opus 5.5, PASS WITH FOLLOW-UPS
  - `npm ci`, `npm run check` (287 tests) and `npm run build` pass; CI and deploy green on 227f7dd; boundary, network, `any`/skip and personal-data greps are clean; no new packages; lint config unchanged; no stored data shape changed.
  - Every "Done when" is met. Starting from a routine copies its items (order, `routineItemId`, rest) in one transaction and names the workout; tests show editing the workout never changes the routine. The diff counts only added, removed, swapped and reordered exercises; "Save to routine" alone changes the routine, keeping targets and rest for kept items.
  - The reviewer's own throwaway test ran the routine flow on Dexie with fake-indexeddb (create, targets, start, swap, add, log, move, diff, finish, apply) and it passed. The kept routine tests use the in-memory repository only.
  - Four styling items Joel found on his iPhone and held for this review: the Routines tab list (bullets, default purple underlined links), a stray bullet on the Log tab's routine list, the workout top bar's Finish button taller than the buttons beside it, and the default "Back to routines" link. Styling only. Follow-up 29b.
  - iPhone checks pass (Joel, 2026-12-03, with light and dark screenshots of the editor): No keeps the routine, Yes saves the new list, the editor fits with no sideways scroll, the RIR row fits the card and "Last time" reads `RIR n`. An exercise added during the workout joins the routine with empty Sets, Reps and Rest, as task 31 specifies.

- 2026-12-02, Milestone 3, Opus 5.5, PASS WITH FOLLOW-UPS
  - `npm ci`, `npm run check` (250 tests) and `npm run build` pass; CI and deploy green on 39b959e; boundary, network, `any`/skip and personal-data greps are clean; only `zod` added (allowed); lint config unchanged.
  - Plugin API is version 1 with a CHANGELOG entry; the host reports all six statuses, stages data migrations and saves them in one transaction, isolates a throwing `activate` and a crashing slot, and scopes storage and settings by plugin id. Restore follows section 6.3 in order; CSV header and quoting match 6.5.
  - The reviewer's own throwaway test on Dexie (fake-indexeddb) round-tripped notes, rest overrides and an in-progress workout deep-equal, and broken references or a newer version changed nothing and fired no event. The kept round-trip fixture lacks those fields, so a future schema slip could drop them unseen. Follow-up 24a.
  - Settings and More look unfinished on the phone: labels sit above some fields and beside others, help text runs on after the field, the plugin row reads "Backup & export active Required", More is a bulleted list of underlined links, and the file picker is the bare browser control. Styling only. Follow-up 23a.
  - iPhone checks pass (Joel, 2026-12-02): backup saved to Files, restore preview counts match, Replace all my data and reload keep every workout, CSV opens with columns lined up and `logged_at`, `time_zone` filled, dark mode fine. The backup reminder banner wasn't seen because his last backup is under 7 days old; its tests (fake clock: none, 3, 8 days, Later) cover it.

- 2026-12-01, Milestone 2, Opus 5.5, PASS WITH FOLLOW-UPS
  - `npm ci`, `npm run check` (154 tests) and `npm run build` pass; CI and deploy green on dc210b3; boundary, network, `any`/skip and personal-data greps are clean; no new packages; lint config unchanged.
  - Every "Done when" is met: "Log set" calls `logSet` at once (one `putSet`); prefill and "Last time" follow section 10 with warm-ups left out; swap is blocked in the menu and in the service; remove, discard and set delete confirm; the 12-hour prompt finishes at the last set's time; the update notice hides during a workout.
  - All 34 new tests run on the in-memory test repository. The reviewer's own throwaway test ran the whole screen on Dexie with fake-indexeddb (start, add, Last time, prefill, log, edit, delete, move, swap, remove, finish, 12-hour finish) and it passed. Follow-up 18a keeps such a test.
  - The 12-hour "Finish" writes the workout straight from `LogScreen.tsx` (`putWorkout` plus its own `workout.finished` emit) instead of through the workout service. It works, but skips the service's checks. Follow-up 18a.
  - "Log set" stays enabled while saving, so a quick double tap can log the same set twice. Follow-up 16a. iPhone checks pass (Joel, 2026-12-01): exercises survive a force-close, three sets survive a force-close between sets, decimal and number keypads, no zoom.

- 2026-12-01, Milestone 1 (second review), Opus 5.5, PASS
  - Follow-up 13a (PR #19) fixed the lost Dexie transaction with one line in the Dexie repository's `transaction`; `workoutService.ts` is unchanged and the core still doesn't import Dexie.
  - `npm ci`, `npm run check` (120 tests) and `npm run build` pass; CI and deploy green on 8b3d492.
  - New `src/integration/workoutServiceDexie.test.ts` runs a whole workout on Dexie. The reviewer's own throwaway checks also showed every repository call inside the transaction, and a write failing partway through rolling back what came before it with no event.
  - `editSet` still keeps `createdAt` on Dexie.
  - `src/integration/` has no lint rule of its own; architecture section 3.3 now says it holds cross-layer tests only.

- 2026-12-01, Milestone 1, Opus 5.5, CHANGES NEEDED
  - `npm ci`, `npm run check` (117 tests) and `npm run build` pass; CI and deploy green on eade685; boundary, network, `any`/skip and personal-data greps are clean; only `dexie` and `fake-indexeddb` added, both allowed.
  - Blocker: on the real Dexie repository (fake-indexeddb), `addExercise`, `moveExercise`, `removeExercise`, `swapExercise`, `setRestSeconds` and `logSet` throw Dexie `PrematureCommitError`, yet their writes are saved and no event fires. Service tests only use the in-memory `testRepo`, so they miss it. Follow-up 13a.
  - Types match section 4.2; database name is `workout-logger`; contract tests are factory-based and cover cascades, transactions and `replaceAll`; seeding is idempotent and keeps archived built-ins archived; platform calls fail quietly.
  - `editSet` never changes `createdAt` (it copies the old set and has no `createdAt` input; a test checks it), so CSV `logged_at` is safe.
  - Looking up a workout exercise scans every finished workout; fine now, slow for task 34 after years of data. Noted in task 34's file.

- 2026-11-30, Milestone 0, Opus 5.5, PASS WITH FOLLOW-UPS
  - Checks, CI and the Pages deploy pass; boundary, network, `any`/skip and personal-data greps are clean.
  - TypeScript pinned to `~6.0` because `typescript-eslint` doesn't support 7 yet; recorded in HISTORY and architecture section 2.
  - iPhone: owner says it works nicely; it opens in airplane mode after one online open from the home screen icon (Nov 30). The first offline try failed only because that open was skipped; MANUAL section 9 now says so.
  - LICENSE copyright line still has a TODO (follow-up 1a).
  - Update notice not yet hidden during a workout; added to task 18's file instead of a follow-up, since it needs the workout screen.

## Follow-up tasks

Fixes a review asks for. Builders pick these up like any task; they come before the next milestone's tasks.

| # | Fix | From review | Status | PR |
|---|---|---|---|---|
| 1a | In `LICENSE`, replace the copyright TODO with the name shown on the repository owner's GitHub profile (ask the owner if none is shown). Read and touch only `LICENSE`. | Milestone 0 | done | #8 |
| 2a | [Logging screen layout](docs/tasks/2a-logging-screen-layout.md): give the active workout screen its missing styles, so logged sets read `1  W  95 × 10` and `2  185 × 8  RIR 2` (no glued number, no double numbering), Weight, Reps and RIR have visible labels, and each exercise card has its name and menu on one line with a small grey "Last time" line. Styling and markup only; the task file lists what to read and touch. | Milestone 2 (found on iPhone after the review, 2026-12-01) | done | #39 |
| 13a | Make workout service writes work on the real Dexie database. Today, inside `repo.transaction`, awaiting an async helper that does no database work (`renumberExercises` when nothing moves, `noteEdit` on an in-progress workout) loses Dexie's transaction, so the next write runs outside it: on Dexie with fake-indexeddb, `addExercise`, `moveExercise`, `removeExercise`, `swapExercise`, `setRestSeconds` and `logSet` throw `PrematureCommitError` while their writes are still saved and no event fires. First add a test that runs the workout service on `createDexieRepository` with fake-indexeddb (start, add, move, swap, rest, log, edit, delete set, remove, rename, finish, discard, plus a failed write that keeps nothing) and see it fail; put it where lint allows both core and storage imports (likely `src/app/`). Then fix so every service write stays in one transaction (for example, never await a helper that skips the database inside a transaction, or make the Dexie repository's `transaction` keep the zone), keeping the core free of Dexie. Read: this row, `docs/tasks/13-exercise-and-workout-services.md`, `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/core/services/testRepo.ts`, `src/storage/dexie/dexieRepository.ts`. Touch: `workoutService.ts`, `dexieRepository.ts` if needed, the new test. | Milestone 1 | done | #19 |
| 16a | Stop a quick double tap on "Log set" from logging two sets. Disable the button while its `logSet` call is running and enable it again when the call ends, failed or not. Add a test where two clicks before the write finishes save one set. Read: this row, `src/app/components/ExerciseCard.tsx`, `src/app/components/SetEntryRow.tsx`, `src/app/components/SetEntry.test.tsx`. Touch: those three files. | Milestone 2 | done | #28 |
| 18a | Finish a stale workout through the workout service, and test the log screen on real Dexie. Today `finishStale` in `LogScreen.tsx` calls `core.repository.putWorkout` and emits `workout.finished` itself. Add an optional `{ finishedAt }` to `workoutService.finishWorkout` (default: the clock's now; refuse a time before `startedAt` or after now; test it in `services.test.ts`) and call it from `finishStale`. Then add `src/integration/logScreenDexie.test.tsx` that mounts `LogScreen` on `createDexieRepository` with fake-indexeddb and seeded exercises: a finished earlier workout, then start, add two exercises, check the "Last time" line and prefill, log with the button, edit, delete, move, swap blocked with sets, remove, finish, and a 12-hour Finish with a fake clock. If lint objects to the integration test importing `src/app`, say so in the PR. Read: this row, `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx`, `src/integration/workoutServiceDexie.test.ts`. Touch: `workoutService.ts`, `services.test.ts`, `LogScreen.tsx`, the new test. | Milestone 2 | done | #29 |
| 23a | Tidy the Settings, More and Backup & export screens, styling and markup only (no behavior or data changes). Settings: every field gets its label on its own line above the control (Default rest, Weight step, Week starts on, Remind me to back up after); help text goes on its own line under its control in small grey text ("How much the + and – buttons change the weight.", "0 turns the reminder off."); the checkbox row keeps the label left and the box right on one line; each plugin row shows the name, then the status as small grey text, then a small "Required" tag, with spacing between them and no list bullet. More: show Library, Settings and Backup & export as full-width tappable rows with a chevron, no bullets or underlines. Backup & export: show the file picker as a normal secondary button reading "Choose a backup file" (hide the bare file input behind it; tapping it still opens the iPhone file picker). Check light and dark mode and that `npm run check` passes; add any test that the button still opens the input. Read: this row, `src/app/screens/SettingsScreen.tsx`, `src/app/screens/MoreScreen.tsx`, `src/plugins/backup/BackupScreen.tsx`, `src/ui/styles/components.css`, `src/ui/index.ts`. Touch: those files (no new UI kit component unless needed, and then add it to `src/ui/`). iPhone check: screenshots of Settings, More and Backup & export in light and dark mode. | Milestone 3 | done | #42 |
| 24a | Make the backup round-trip fixture cover every optional field. In `makeFixture.ts` add made-up `notes` on one exercise, one workout, one workout exercise and one set (one note with a comma, a quote and a line break), `restSeconds` on one workout exercise, and one `in_progress` workout (`finishedAt: null`) with a logged set. Keep the existing tests passing; `backup.test.ts` and `src/integration/backupDexie.test.ts` must still show the second export deep-equal to the first. Read: this row, `src/core/backup/__fixtures__/makeFixture.ts`, `src/core/backup/backup.test.ts`, `src/integration/backupDexie.test.ts`, `src/core/model/types.ts`. Touch: `makeFixture.ts`, and the two tests only if a count they check changes. | Milestone 3 | done | #43 |
| 29a | [Routine editor layout, RIR row fit and "Last time" wording](docs/tasks/29a-routine-editor-layout.md): make the routine editor fit the phone, so each exercise sits in its own box with no bullet, its Sets, Reps and Rest (sec) boxes sit side by side within a 320 px wide screen with no sideways scroll, and Move up, Move down and Remove fit on one compact row under them. On the logging screen, make the RIR chip row (`0` to `5` and `–`) fit inside the exercise card, and write RIR in the "Last time" line as `185×8 RIR 2` instead of `185×8 @2`. Styling, markup and that one wording change; the task file lists what to read and touch. | Task 29 (found on iPhone during milestone 4, 2026-12-02) | done | #48 |
| 29b | [Routine lists, back link and workout header styling](docs/tasks/29b-routine-lists-and-header-styling.md): make each routine on the Routines tab a box with its name (no purple underlined link, no bullet), a small grey exercise count and Start on the right; give the Log tab's routine list the same boxes with no stray bullet; line up the active workout's top bar so the name, time, Finish and `⋯` are one 44 px tall row; and style "Back to routines" as a blue back link with a chevron. Styling and markup only; the task file lists what to read and touch. | Milestone 4 (Joel's iPhone, held for the review on 2026-12-02) | done | #51 |
| 33a | Make "Rest ended … ago" show after the phone is locked or the app is left. (1) Nothing emits `app.visible` or `app.hidden` today. Add `src/core/visibility.ts` exporting `watchVisibility(core): () => void`, which calls `core.platform.onVisibilityChange` and emits `app.visible` or `app.hidden` with `{ at: new Date(core.platform.now()).toISOString() }`; test it with a fake platform; call it once in `src/main.tsx` after `createCore` (not inside `createCore`, whose tests pass a bare platform). (2) In the rest timer, a rest that ends while the app is away must become "Rest ended … ago" (10 s, no chime, no haptic), never "Rest over": on `app.hidden` remember that the app was away; and in the tick, if the rest is over and either the app was away since the rest started or the tick is more than 1 s past `endsAt` (iOS runs late timers before the visibility event), take the "ended" path. Keep the chime path for a tick that reaches zero on time while visible. Add tests with fake timers: hidden then visible after the end; a single late tick (now 40 s past `endsAt`, visible) shows "Rest ended 0:40 ago" and no chime; an on-time tick still chimes. Read: this row, `src/core/index.ts`, `src/core/events/types.ts`, `src/platform/platform.ts`, `src/main.tsx`, `src/plugins/rest-timer/restTimer.ts`, `src/plugins/rest-timer/restTimer.test.tsx`. Touch: `src/core/visibility.ts` and its test, `src/main.tsx`, `restTimer.ts`, `restTimer.test.tsx`. iPhone check: set rest to 0:30, log a set, lock about a minute, unlock: "Rest ended … ago" shows for about 10 seconds with no "Rest over" flash. | Milestone 5 | done | #56 |
| 33b | Move the rest bar into the workout header so it never covers the workout. Today `.rest-bar` is `position: fixed` above the tab bar and hides Add exercise at the bottom. Make `.workout-header` sticky at the top of the scrolling page (`position: sticky; top: 0`, `z-index` above the cards, `background: var(--color-bg)`, `flex-wrap: wrap`, with padding so cards don't show through), keep its first row (name, time, Finish, `⋯`) one 44 px tall row as fix 29b set out, and make the rest bar a full-width second row inside it (`position: static; flex-basis: 100%`, no fixed offsets). Styling only. Check light and dark mode and 320 px wide, and that nothing on the Log screen is covered with a rest running. Read: this row, `src/ui/styles/components.css` (the `.workout-header` rules), `src/plugins/rest-timer/restBar.css`, `src/app/components/WorkoutHeader.tsx`. Touch: `components.css`, `restBar.css`. iPhone check: with a rest running, scroll to the bottom: Add exercise is fully visible, and the bar stays at the top under the workout name while scrolling. | Milestone 5 | done | #57 |
| 34a | [Workout detail polish and swipe to delete in History](docs/tasks/34a-workout-detail-polish-and-swipe-delete.md): Back on a workout goes to the screen you came from (History, not always Log), Edit and Done get space around them, an exercise with no sets reads "No sets logged", and in History's Workouts list a left swipe shows a red Delete button that asks the core to confirm and delete (new built-in-only `deleteWorkout` capability, plugin API stays version 1). The task file lists what to read and touch. | Milestone 6 (Joel's iPhone, 2026-12-04; swipe delete added at his request the same day) | done | #64 |

# Milestones

Each milestone ends with `/review-milestone N`. When it passes, the reviewer tags that commit `mN` (m0, m1, ...). The next review reads only the changes since that tag. After milestone 9, `/final-gate` (run on the Fable model) decides on version 1.0.0.

## Milestone 0: Scaffolding, CI and deploy

An empty app that builds, is checked on every change, deploys to GitHub Pages and installs on the iPhone home screen.

| Task | Title | Depends on |
|---|---|---|
| 1 | [Project scaffold](tasks/01-project-scaffold.md) | nothing |
| 2 | [Lint rules for import boundaries](tasks/02-lint-rules-for-import-boundaries.md) | 1 |
| 3 | [CI workflow](tasks/03-ci-workflow.md) | 1, 2 |
| 4 | [Deploy to GitHub Pages](tasks/04-deploy-to-github-pages.md) | 3 |
| 5 | [PWA manifest, icons and offline](tasks/05-pwa-manifest-icons-and-offline.md) | 4 |
| 6 | [App shell and shared UI kit](tasks/06-app-shell-and-shared-ui.md) | 5 |

## Milestone 1: Core data layer

All data, rules and events, fully tested, with no screens yet.

| Task | Title | Depends on |
|---|---|---|
| 7 | [Data model and helpers](tasks/07-data-model-and-helpers.md) | 1 |
| 8 | [Repository interface and Dexie implementation](tasks/08-repository-interface-and-dexie-implementation.md) | 7 |
| 9 | [Core event bus](tasks/09-core-event-bus.md) | 7 |
| 10 | [Settings service](tasks/10-settings-service.md) | 8 |
| 11 | [Platform service (web)](tasks/11-platform-service-web.md) | 7 |
| 12 | [Built-in exercise library and seeding](tasks/12-built-in-exercise-library-and.md) | 8 |
| 13 | [Exercise and workout services](tasks/13-exercise-and-workout-services.md) | 8, 9, 10, 12 |

## Milestone 2: First logging screen

Free logging works on the phone: start, add exercises, log, edit, finish, and see last time's numbers.

| Task | Title | Depends on |
|---|---|---|
| 14 | [Core context, useQuery and exercise picker](tasks/14-core-context-usequery-and-exercise.md) | 6, 13 |
| 15 | [Active workout screen: start and add exercises](tasks/15-active-workout-screen-start-and.md) | 14 |
| 16 | [Set entry and logging](tasks/16-set-entry-and-logging.md) | 15 |
| 17 | [Edit and delete sets; reorder, swap and remove exercises](tasks/17-edit-and-delete-sets-reorder.md) | 16 |
| 18 | [Finish, discard and resume](tasks/18-finish-discard-and-resume.md) | 17 |
| 19 | [Last time's numbers](tasks/19-last-times-numbers.md) | 16 |

## Milestone 3: Plugin host and backup

Plugins load safely, and backup lands early: JSON backup and restore, CSV export, backup nudge.

| Task | Title | Depends on |
|---|---|---|
| 20 | [Plugin API types](tasks/20-plugin-api-types.md) | 9, 13 |
| 21 | [History query implementation](tasks/21-history-query-implementation.md) | 19, 20 |
| 22 | [Plugin host](tasks/22-plugin-host.md) | 10, 11, 20, 21 |
| 23 | [UI extension points and Settings screen](tasks/23-ui-extension-points-and-settings.md) | 6, 22 |
| 24 | [Backup core: snapshot, migrate, restore](tasks/24-backup-core-snapshot-migrate-restore.md) | 8, 10, 22 |
| 25 | [Backup plugin: JSON export and restore screen](tasks/25-backup-plugin-json-export-and.md) | 23, 24 |
| 26 | [CSV export](tasks/26-csv-export.md) | 25 |
| 27 | [Backup nudge and persistent storage](tasks/27-backup-nudge-and-persistent-storage.md) | 25 |

## Milestone 4: Routines

Saved routines, starting from one, and "Save changes to this routine?".

| Task | Title | Depends on |
|---|---|---|
| 28 | [Routine service](tasks/28-routine-service.md) | 13 |
| 29 | [Routines screens](tasks/29-routines-screens.md) | 14, 28 |
| 30 | [Start a workout from a routine](tasks/30-start-a-workout-from-a.md) | 18, 29 |
| 31 | ["Save changes to this routine?"](tasks/31-save-changes-to-this-routine.md) | 30 |

## Milestone 5: Rest timer

A rest timer that stays accurate after the phone sleeps.

| Task | Title | Depends on |
|---|---|---|
| 32 | [Rest time per exercise in the UI](tasks/32-rest-time-per-exercise-in.md) | 17, 29 |
| 33 | [Rest timer plugin](tasks/33-rest-timer-plugin.md) | 23, 32 |

## Milestone 6: History and editing past workouts

History list, per-exercise history, and editing or deleting past workouts.

| Task | Title | Depends on |
|---|---|---|
| 34 | [Workout detail and editing (core)](tasks/34-workout-detail-and-editing-core.md) | 17, 21, 23 |
| 35 | [History plugin](tasks/35-history-plugin.md) | 21, 23, 34 |

## Milestone 7: Calendar

Month calendar of workouts.

| Task | Title | Depends on |
|---|---|---|
| 36 | [Calendar plugin](tasks/36-calendar-plugin.md) | 21, 23, 34 |

## Milestone 8: Exercise library and custom exercises

Exercises know whether the weight is each side and whether reps are per side; browse the library, create custom exercises, archive.

| Task | Title | Depends on |
|---|---|---|
| 36a | [Each-side weights and one-side reps](tasks/36a-each-side-weights-and-one-side-reps.md) | 12, 13, 17, 24, 26, 34, 35 |
| 37 | [Library screen and custom exercises](tasks/37-library-screen-and-custom-exercises.md) | 14, 23, 36a |

## Milestone 9: iPhone polish and version 1.0

A Done button on exercise cards, an optional shorter rest after warm-up sets, swipe from the left edge to go back, exercises saved in the order done, session and week summary cards in History, fit and finish on iPhone, privacy lock-down, browser tests in CI, user guide, version 1.0.0.

| Task | Title | Depends on |
|---|---|---|
| 37c | [Done button on exercise cards](tasks/37c-done-button-on-exercise-cards.md) | 17, 18, 31, 36a |
| 37d | [Rest after warm-up sets](tasks/37d-rest-after-warm-up-sets.md) | 33, 33a |
| 33c | [Fix: sheets over the whole screen](tasks/33c-sheets-over-the-whole-screen.md) | 6, 33b |
| 37e | [Swipe from the left edge to go back](tasks/37e-swipe-from-left-edge-to-go-back.md) | 6, 34a, 37, 37b |
| 37f | [Save exercises in the order you did them](tasks/37f-save-exercises-in-the-order-done.md) | 18a, 31, 37c |
| 37g | [Session and week summary cards](tasks/37g-session-and-week-summary-cards.md) | 34a, 35, 36a, 37b, 37f |
| 38 | [Install hint and iOS fit and finish](tasks/38-install-hint-and-ios-fit.md) | 6, 11 |
| 39 | [Keep screen on during workouts](tasks/39-keep-screen-on-during-workouts.md) | 11, 18 |
| 40 | [Content Security Policy and privacy audit](tasks/40-content-security-policy-and-privacy.md) | 25 |
| 3a | [Fix: browser tests in CI](tasks/3a-browser-tests-in-ci.md) | 3, 33c, 36c, 37h, 39a, 40 |
| 41 | [User guide and version 1.0.0](tasks/41-user-guide-and-version-1.md) | all earlier tasks |

## Milestone 10: Cardio

Exercises can be strength or cardio. A cardio exercise logs time, with optional distance, machine settings and a 0 to 10 effort, as one block or as intervals; built-in treadmill, outdoor, elliptical, bike, rower, stair climber and boxing exercises; custom cardio exercises; cardio in backups, the CSV and History. Strength numbers never include cardio. Design and research: `docs/data-model.md` section 4.6.

| Task | Title | Depends on |
|---|---|---|
| 42 | [Cardio data shape (schema version 5)](tasks/42-cardio-data-shape.md) | 3d, 18e, 18f, 19a, 35b |
| 43 | [Cardio built-in exercises](tasks/43-cardio-built-in-exercises.md) | 42 |
| 43a | [Boxing built-in exercises](tasks/43a-boxing-built-in-exercises.md) | 43, 47 |
| 44 | [Cardio pieces in the workout and history services](tasks/44-cardio-pieces-in-the-workout-service.md) | 42, 43 |
| 45 | [Cardio card on the Log screen](tasks/45-cardio-card-on-the-log-screen.md) | 44 |
| 46 | [Edit and delete cardio pieces, and cardio on workout detail](tasks/46-edit-cardio-pieces-and-workout-detail.md) | 45 |
| 47 | [Custom cardio exercises, Cardio filter, and cardio in routines](tasks/47-custom-cardio-exercises-library-and-routines.md) | 45 |
| 48 | [Cardio in the CSV](tasks/48-cardio-in-the-csv.md) | 44 |
| 49 | [Cardio in History](tasks/49-cardio-in-history.md) | 44, 46 |
| 50 | [Cardio timer, data and service (schema version 6)](tasks/50-cardio-timer-data-and-service.md) | 44, 46, 48 |
| 51 | [Start, Stop and Next on the cardio card](tasks/51-cardio-timer-on-the-card.md) | 50 |

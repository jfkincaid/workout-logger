# Task 37g: Session and week summary cards

Milestone 9: iPhone polish and version 1.0
Depends on: 34a, 35, 36a, 37b, 37f (each must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-06), not a fix. It is numbered 37g so it is built after task 37f and before task 38, without renumbering tasks 38 to 41.

## The problem

After a workout, nothing sums it up: the detail screen lists every set, and History lists each workout's set count, but there's no total for the session and no way to see how this week compares with last week.

## The design

Two small, quiet cards. Nothing to tap, no settings, nothing on the logging screen. Someone who doesn't care about totals can scroll past them.

### Session card (top of a finished workout's detail screen)

```
58 min · 5 exercises · 18 working sets
┌──────────────┐ ┌──────────────┐
│ Hard sets    │ │ Total volume │
│ 14           │ │ 18,420 lb    │
└──────────────┘ └──────────────┘
Quads 8 · Hamstrings 4 · Glutes 2
```

- Shown under the Edit button, above the exercises, only when the workout is finished and not being edited. The screen's own heading already shows the name and date, so the card doesn't repeat them.
- First line: duration (`finishedAt − startedAt`, written as History writes it), the number of exercises in the workout, and the number of working sets. Same counts as the workout's History row.
- The muscle line lists each muscle with at least one hard set, most first; ties follow the order of the `Muscle` type. Leave the line out when there are no hard sets.

### Week card (top of History's Workouts view)

```
This week                Dec 6 to Dec 12
┌──────────────┐ ┌──────────────┐
│ Hard sets    │ │ Total volume │
│ 52           │ │ 61,300 lb    │
│ last week 47 │ │ last week 58,900 │
└──────────────┘ └──────────────┘
4 workouts · 3 h 52 min
Chest     ██████░░░░  12
Back      ███████░░░  14
...
```

- "This week" is the week holding today, starting on the user's **Week starts on** setting (`weekStartsOn` from `ctx.settings.core()`; default Sunday). "Last week" is the full week before it. Today's date and each workout's day both use the local date (`Workout.localDate`), so a workout counts in the week it was done.
- Shown under the Workouts / Exercises toggle, in the Workouts view only. Hidden when neither this week nor last week has a finished workout (a new user sees nothing).
- Each tile shows this week's number and, under it in small grey text, `last week N`. No arrows, colours or percentages: the two numbers side by side are enough, and this week is usually still in progress.
- The line under the tiles: finished workouts this week and their total duration (`4 workouts · 3 h 52 min`; `1 workout` when one).
- Per-muscle bars: this week's hard sets by muscle, one row each, most first (ties by the `Muscle` type's order), only muscles with at least one. Each bar's length is its count divided by the largest count. Label, bar, number on one line. No bars when there are no hard sets this week.

### What counts (use these exactly)

All of it comes from finished workouts. In-progress workouts never count.

- **Working sets only.** Warm-ups never count toward any number on either card.
- **Total volume** = the sum over working sets of load × reps, in lb, rounded to a whole number and written with thousands separators (`18,420 lb`). Load and reps follow the rule already in `docs/data-model.md` (the paragraph after the types):
  - load per rep = `weight × 2` when the exercise's `weightMeans` is `'each'`, otherwise `weight`;
  - reps = `reps × 2` when the exercise's `sides` is `'unilateral'`, otherwise `reps`.
  - So `50 each × 8` (dumbbell bench) is 800 lb, `50 × 8 each side` (one-arm row) is 800 lb, and `25 each × 8 each side` (dumbbell split squat) is 800 lb.
  - A set saved in kg is converted with `ctx.history.convertWeight` first (none are, in version 1).
  - Bodyweight exercises count only the added load they were logged with, so a pull-up logged at 0 adds 0. The app doesn't store body weight.
- **Hard sets** = working sets whose RIR is 3 or less. A working set with no RIR logged is not hard. A one-side-at-a-time set counts as one hard set, not two (one set worked each side once). Label it **Hard sets**.
- **Muscle** = the exercise's `primaryMuscle` only; each hard set adds 1 to it. `secondaryMuscles` don't count.
- **No RIR at all:** when no working set in the card's scope (the workout, or this week) has an RIR, the Hard sets tile shows `–` with `no RIR logged` under it, instead of a misleading 0. The week card's `last week` line still shows last week's number.
- **Archived exercises still count.** Past workouts stay valid when an exercise is archived, and `getWorkout` already returns archived exercises.
- **Edits count.** A past workout edited or deleted later changes both cards (they refresh on `workout.finished`, `workout.edited`, `workout.deleted` and `data.restored`, as History does today).

### Why these numbers (research)

- Growth studies count **hard sets per muscle per week**. Schoenfeld, Ogborn and Krieger (2017, *Journal of Sports Sciences*) found muscle growth rises with weekly sets per muscle. Robinson and colleagues (2024, *Sports Medicine*) found growth improves as sets are taken closer to failure. That is why the week card is the one with muscle bars.
- **RIR 3 or less** is a common cut-off for a "hard" set, not a line a study drew; growth falls off gradually further from failure. Joel chose it on 2026-12-06.
- **Primary muscle only** is simpler than some research methods, which also count half a set for secondary muscles (for example Pelland and colleagues' dose-response analysis). It undercounts muscles worked as helpers, such as triceps on a bench press.
- **Total volume** (weight × reps) is a common way to track workload, but it tracks muscle growth less well than hard-set counts. The card shows it beside Hard sets, not as the headline.

## Where it's built

Inside the **History plugin**, not a new plugin. The week card has to sit on History's own screen, and a plugin can't put anything on another plugin's screen (no slots exist there, and section 3.3 forbids cross-plugin imports, which the milestone 7 review caught). The session card goes in a new core slot that History registers, using only `ctx`. History already reads every workout through `ctx.history`.

## Read first, and only these

- `docs/plugin-api.md`: section 5.1 (UI and History parts), 5.4
- `docs/data-model.md`: section 4.2 (`Exercise`, `Workout`, `WorkoutSet`, and the paragraph after the types)
- `src/plugin-api/index.ts`, `src/plugin-api/CHANGELOG.md`
- `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`
- `src/plugins/history/index.tsx`, `HistoryScreen.tsx`, `WorkoutsView.tsx`, `format.ts`, `useRefresh.ts`, `history.css`, `history.test.tsx`
- `src/ui/index.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. New slot (`src/plugin-api/index.ts`, `WorkoutDetailScreen.tsx`)

Add `'workoutDetail.summary'` to `SlotName`, commented `// top of a finished workout's detail screen, under Edit (task 37g)`. In `WorkoutDetailScreen.tsx`, render `<Slot name="workoutDetail.summary" workoutId={workout.id} />` right after the Edit / Done actions, only when the workout is finished and not being edited. Also add `Muscle` to the type-only imports and re-exports at the top of `index.ts` (it isn't re-exported today). Add one dated line to `CHANGELOG.md`: new `workoutDetail.summary` slot and `Muscle` type re-export, not breaking, `PLUGIN_API_VERSION` stays 1 (section 5.4).

### 2. The numbers (`src/plugins/history/summary.ts`, new, plain TypeScript)

Pure functions, no database access, no `Date.now()`:

```ts
export interface Totals {
  workoutCount: number;
  durationSeconds: number;            // sum of finished workouts' durations
  exerciseCount: number;              // workout exercises (session card)
  workingSetCount: number;
  volumeLb: number;                   // rounded to a whole number
  hardSets: number;
  hasRir: boolean;                    // some working set in scope has an RIR
  hardSetsByMuscle: [Muscle, number][]; // most first, ties in Muscle-type order, zeros left out
}
export function totals(details: readonly WorkoutDetail[], convert: HistoryQuery['convertWeight']): Totals;
export function weekOf(today: LocalDate, weekStartsOn: 0 | 1): { from: LocalDate; to: LocalDate };
export function previousWeek(week: { from: LocalDate; to: LocalDate }): { from: LocalDate; to: LocalDate };
export function muscleLabel(m: Muscle): string;     // 'lower_back' -> 'Lower back', 'full_body' -> 'Full body'
export function volumeLabel(lb: number): string;     // 18420 -> '18,420 lb'
```

`Muscle`, `LocalDate`, `WorkoutDetail` and `HistoryQuery` come from `src/plugin-api`. Keep the plugin's own list of muscles in type order for tie-breaks and labels; don't import `src/app`. Do date math on `YYYY-MM-DD` strings with UTC dates so time zones and daylight saving can't shift a day. Get today's local date from `ctx.platform.now()` with the plugin's own small helper (the calendar has one; copy, don't import).

### 3. Session card (`src/plugins/history/SessionCard.tsx`, new)

Registered in `index.tsx` with `ctx.ui.registerSlot('workoutDetail.summary', SessionCard)`. Loads `ctx.history.getWorkout(workoutId)`, renders nothing for a missing or in-progress workout, and reloads on the refresh events (reuse the plugin's `useRefresh`).

### 4. Week card (`src/plugins/history/WeekCard.tsx`, new)

Rendered at the top of `WorkoutsView.tsx` (under the toggle in `HistoryScreen`). Reads `weekStartsOn`, lists finished workouts for this week and last week with `ctx.history.listWorkouts({ from, to })`, loads each with `getWorkout`, and passes them to `totals`. Takes the view's `version` so it reloads with the list.

### 5. Look

Styles in `history.css` with theme colours only (light and dark). Two tiles side by side at phone width, small grey labels, the number at about 24 px, the rest at body or small size. Bars are thin (about 8 px) in the accent colour on a faint track. The cards must fit a 375 px wide screen with no sideways scroll and must not push the first workout row far down: keep the week card within about a third of the screen when it has four muscle rows.

Bump the History plugin's `version` to `1.3.0`. Its `apiVersion` stays.

## Files to touch

`src/plugin-api/index.ts`, `src/plugin-api/CHANGELOG.md`, `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`, `src/plugins/history/index.tsx`, `src/plugins/history/WorkoutsView.tsx`, `src/plugins/history/history.css`, `src/plugins/history/history.test.tsx`, `src/plugins/history/summary.ts`, `src/plugins/history/summary.test.ts`, `src/plugins/history/SessionCard.tsx`, `src/plugins/history/WeekCard.tsx` (all new as named), your STATUS.md row. No new npm packages. No change to stored data, `DATA_SCHEMA_VERSION`, backup or CSV code, `src/core` or other plugins.

## Done when

- `summary.test.ts`, with made-up workouts:
  - warm-ups add nothing to volume, sets or hard sets;
  - volume: `185 × 8` total is 1,480; `50 each × 8` is 800; `50 × 8 each side` is 800; `25 each × 8 each side` is 800; a bodyweight set at 0 adds 0; a kg set is converted;
  - hard sets: RIR 0, 2 and 3 count; RIR 4 doesn't; no RIR doesn't; a unilateral hard set counts once;
  - `hasRir` is false when no working set has an RIR, true when one does;
  - by muscle: primary only, most first, ties in type order, zeros left out; an archived exercise still counts;
  - `weekOf` for every weekday with Sunday and with Monday starts, across a month end, a year end and a daylight-saving weekend; `previousWeek` gives the 7 days before;
  - `muscleLabel` and `volumeLabel` (`0 lb`, `999 lb`, `18,420 lb`, `1,234,567 lb`).
- `history.test.tsx`:
  - the week card shows this week's and last week's hard sets and volume, the workout count and duration, and muscle bars in order;
  - a workout on the last day of last week counts in last week, and the first day of this week in this week, under both week starts;
  - in-progress workouts don't count;
  - with no workouts in either week the card isn't shown; with only last week's, this week shows 0 and the `last week` numbers;
  - with no RIR this week, the Hard sets tile shows `–` and `no RIR logged`;
  - the card updates after `workout.edited`, `workout.deleted` and `data.restored`;
  - the session card registered on `workoutDetail.summary` shows the duration, exercise and working set counts, both tiles and the muscle line for a fixture workout.
- `WorkoutDetail.test.tsx`: a component registered on `workoutDetail.summary` shows for a finished workout, not while editing and not for an in-progress one.
- Lint passes with no new rule exceptions (no import outside `plugin-api`, `ui`, the plugin's own folder and `preact`).
- `npm run check` and `npm run build` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Open History. The week card sits at the top of the Workouts list with this week's dates, Hard sets and Total volume, `last week` under each, the workout count and time, and a bar per muscle. It fits the width with no sideways scroll, and the first workout row is still on screen.
2. Open a finished workout. The session card sits under Edit: time, exercise and set counts, Hard sets, Total volume and the muscle line. Tap Edit: the card goes away. Tap Done: it comes back.
3. Check one number by hand: a dumbbell exercise logged as `50 each × 8` should add 800 lb to the volume, and a working set at RIR 3 should add one hard set.
4. Edit a past workout from this week (change a weight) and go back to History: the week card's volume changes.
5. Switch Settings, Week starts on, to Monday: the week card's dates move to a Monday start.
6. Check both cards in light and dark mode.

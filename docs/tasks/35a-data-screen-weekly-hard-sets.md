# Fix 35a: Data screen with weekly hard sets

Follow-up after version 0.9.0 (Joel, 2026-12-24, "Write the spec"). Planning page with sample charts: "Data tab: sample charts and plan" (Claude artifact, Dec 24; not in the repository).
Depends on: 35, 36a, 36c, 37g, 41a (each must show `done` in STATUS.md).

Adds a new built-in plugin, `data`, with one screen. No data, schema, plugin API or CSV change. No new npm packages. Fix 35b adds the second card to this screen.

## The problem

Joel wants to see what his logs add up to, worked out on the phone with nothing sent anywhere. The History plugin shows this week's totals (task 37g) but nothing across weeks.

## The design

A **Data** screen, opened from **More** (its tab sorts after History and Calendar, and the tab bar is full, so the app puts it under More by itself). It reads only through `ctx.history` and asks for no capabilities.

The screen has one card in this fix, **Hard sets per week**:

- A table with one column per week: this week and the 3 weeks before it, oldest on the left, weeks starting on `weekStartsOn` from `ctx.settings.core()`. Each column header reads `Week of Dec 6` with a second line `3 workouts` (`1 workout`, `0 workouts`).
- One row per muscle that has at least one hard set in those 4 weeks, labelled like the History week card (`Lower back`). Rows sorted by their 4-week total, most first; ties in `Muscle`-type order (the same order History uses). A last row, **All muscles**, holds each week's total in bold.
- Each cell shows its count, or is blank for 0, on a shade that darkens with the count: 0 none, 1 to 3, 4 to 6, 7 to 9, 10 or more. Shades come from `--color-accent` mixed into `--color-surface` (for example `color-mix(in srgb, var(--color-accent) 20%, var(--color-surface))` for the lightest, then 40%, 65%, 90%); the two darkest shades use `--color-accent-text` for the number. Each cell also has an `aria-label` such as `Chest, week of Dec 6: 9 hard sets`, so the shade is never the only cue.
- Under the table, in small muted text: `Working sets at RIR 3 or less, counted for each exercise's main muscle. Studies usually count 10 to 20 hard sets a week per muscle, including muscles worked indirectly, so these numbers run low.`
- If any working set in those 4 weeks has no RIR, one more muted line: `3 working sets have no RIR, so they aren't counted.` (`1 working set has` for one.) This shows Joel sets that may be warm-ups marked as working.
- Empty states: no finished workouts in the 4 weeks: `No workouts in the last 4 weeks.` Workouts but no hard sets: `No hard sets yet. Hard sets are working sets with RIR 3 or less.`

Definitions, the same as the History week card (task 37g, `src/plugins/history/summary.ts`): a hard set is a set with `kind === 'working'`, `rir !== null` and `rir <= 3`, counted for `exercise.primaryMuscle`. Only finished workouts count (`listWorkouts` leaves in-progress ones out by default). A workout belongs to the week of its `localDate`.

Choices made, so the builder doesn't have to:

- **Plugins can't import other plugins**, so copy the small helpers you need (`weekOf`, `localDateOf`, `muscleLabel`, `MUSCLES`, `useRefresh`) into this plugin's folder, as the Calendar plugin did in fix 36b. Don't move or change the History plugin's files.
- **The chart is an HTML table**, styled with the plugin's own CSS. No SVG, no chart library.
- **One read for the screen:** `listWorkouts({ from, to, order: 'oldest' })` for the 12 weeks ending this week (fix 35b needs 12 weeks; this card uses the last 4), then `getWorkout` for each, in one `Promise.all`. Write the counting as a pure function on `WorkoutDetail[]` so it can be tested without the screen.
- **Refresh** on `workout.finished`, `workout.reopened`, `workout.edited`, `workout.deleted` and `data.restored`, as History's `useRefresh` does.
- **Wide tables:** the table sits in a container with `overflow-x: auto`, the muscle column stays visible (`position: sticky; left: 0` with the card's background), and the page itself never scrolls sideways at 320 px.
- **Icon:** add `chart` to `src/ui/Icon.tsx` (`IconName` and `PATHS`), drawn like the others with `M4 20h16M7 16v-5M12 16V6M17 16v-8`. The tab uses it; under More it shows as a plain row like the other plugin screens.
- **Settings > Plugins** lists the plugin with its description, and switching it off hides the screen, like any plugin. Nothing else to add.

## Read first, and only these

- `docs/plugin-api.md`: section 5.1 (`HistoryQuery`, `WorkoutDetail`, `UiApi`, `NavTabDef`) and 5.2
- `docs/architecture.md`: section 3.3 (import boundaries)
- `src/plugins/history/index.tsx`, `src/plugins/history/summary.ts`, `src/plugins/history/WeekCard.tsx`, `src/plugins/history/useRefresh.ts`, `src/plugins/history/history.css`
- `src/plugins/calendar/index.tsx` (a plugin with its own copied helpers)
- `src/plugins/registry.ts`, `src/ui/Icon.tsx`, `src/ui/styles/tokens.css`
- `src/plugins/history/history.test.tsx`: only the fixture helpers at the top and one screen test, to see how a plugin screen is tested with a fake context
- `src/app/help/helpContent.ts`, and the `### Export to a spreadsheet (CSV)` and `### Update the app` sections of `README.md`

Open other files only if a check fails, and name them in the pull request.

## Build

1. `src/plugins/data/hardSets.ts`: `weeklyHardSets(details, weeks)` returns, for each week, its workout count, total hard sets, a count per muscle, and the number of working sets with no RIR. Plus the copied date and muscle helpers (or put those in `dates.ts` and `muscles.ts` in the same folder).
2. `src/plugins/data/DataScreen.tsx`, `HardSetsCard.tsx`, `useRefresh.ts`, `data.css`.
3. `src/plugins/data/index.tsx`: manifest `id: 'data'`, `name: 'Data'`, `version: '1.0.0'`, `apiVersion: PLUGIN_API_VERSION`, `description: 'Charts from your own logs, worked out on this phone.'`; registers screen `data` (title `Data`) and nav tab `{ id: 'data', label: 'Data', icon: 'chart', screenId: 'data', order: 40 }`.
4. `src/plugins/registry.ts`: add `{ plugin: data, builtIn: true }` after calendar.
5. `src/ui/Icon.tsx`: the `chart` icon.
6. README and Help, kept the same (README line 11 asks for that): a new section **Data**, placed just before **Update the app**, with one sentence: `More, then Data, shows your hard sets per muscle for this week and the three weeks before, worked out on this phone.` In README it is `### Data`; in `helpContent.ts` a section with `title: 'Data'`. If a Help test checks the number of sections, update its expected count and list that in the pull request.

## Files to touch

`src/plugins/data/` (new folder: the files above plus `hardSets.test.ts` and `data.test.tsx`), `src/plugins/registry.ts`, `src/ui/Icon.tsx`, `src/app/help/helpContent.ts`, `README.md` (the new Data section), your STATUS.md row. No new npm packages.

## Done when

- `hardSets.test.ts` (made-up data, weeks starting Sunday): two workouts in one week and one in the next give the right counts per muscle and per week; a warm-up never counts; a working set at RIR 4 doesn't count; a working set with no RIR doesn't count and is counted as "no RIR"; a workout dated Saturday and one dated the next Sunday land in different weeks; with `weekStartsOn` 1, a Sunday workout lands in the week that started the Monday before; a workout older than the 4 weeks is left out of this card.
- `data.test.tsx`: the screen shows 4 week columns with the right headers and workout counts; muscles sorted by total with the **All muscles** row last; a 0 cell is blank; the "no RIR" line appears only when there are such sets, with the right count and singular wording; both empty states; it re-reads after `workout.edited`.
- The registry test (or a new one) shows the `data` plugin loads, its screen is registered, and its tab is under More, not in the bar, with today's other plugins.
- `npm run lint` passes with no change to lint rules: the plugin imports only `plugin-api`, `ui`, its own folder and `preact`.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Open **More**: a **Data** row is there. Tap it.
2. The Hard sets per week table shows this week and the 3 before, with each week's workout count, and the numbers match the History week card for this week.
3. Turn the phone sideways and back, and try light and dark mode: the table fits, or scrolls inside its card with the muscle names staying put; the page doesn't move sideways.
4. Edit a past workout's set from working to warm-up, go back to Data: that week's count drops by one.
5. In Settings > Plugins, switch Data off and reload: the More row is gone. Switch it back on.

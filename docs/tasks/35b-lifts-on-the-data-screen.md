# Fix 35b: Lifts on the Data screen

Follow-up after version 0.9.0 (Joel, 2026-12-24, "Write the spec"), second card of the Data screen from fix 35a.
Depends on: 35a (must show `done` in STATUS.md).

Adds a **Lifts** card under the Hard sets card. Changes only the `data` plugin's folder, Help and README. No data, schema, plugin API or CSV change. No new npm packages.

## The problem

Joel's question after a few weeks is "is each lift moving?". Early on the answer is often "same weight, one more rep" (made-up example: 115 × 8, then 115 × 9, then 115 × 10). Adding reps at the same weight counted as progress about as well as adding load in Plotkin 2022 (https://pubmed.ncbi.nlm.nih.gov/36199287/), so the card says that in words first.

## The design

**Lifts** lists every exercise with working sets in at least 2 finished workouts in the screen's 12-week window (fix 35a already loads it). The exercise most recently done comes first.

For each exercise, a row with:

1. **Its name**, then a plain note comparing its last two sessions' best sets (best is defined below):
   - weight higher: `Up 5 lb` (the difference, as stored; for an each-side exercise `Up 5 lb each`);
   - same weight, more reps: `Same weight, 1 more rep` (`2 more reps`);
   - same weight and reps: `Same as last time`;
   - same weight, fewer reps: `Same weight, 1 fewer rep` (`2 fewer reps`);
   - weight lower: `Lighter than last time` (no judgment; a lighter day is often planned).
2. **Its last sessions**, up to 6, oldest on the left, each as a date and its best set: `Dec 7  115 × 8`, using `setText` from `src/ui` so each-side and one-side exercises read as they do elsewhere.
3. **A small line** under them: one dot per session at its estimated max, joined left to right, drawn as an inline SVG with a `viewBox` so it scales to the card's width. No axis, no numbers on it; it shows the shape only. `aria-hidden="true"`, since the dates and sets above already say it in words.

**Best set of a session:** among its working sets with `rir !== null` and `weight > 0`, the one with the highest estimated max, `weight × (1 + (reps + rir) / 30)` (Epley, using reps plus reps in reserve). Ties go to the earlier set. A session with no such set has no best set and is left out of this card, so an exercise needs 2 sessions that have one.

Under the card, in small muted text: `Best set = highest estimated max, from weight, reps and RIR. Read it as a comparison between your own sessions, not a true max.`

Choices made, so the builder doesn't have to:

- **Body-weight moves** (all sets at 0 lb) don't appear; add a muted line `Body-weight exercises aren't shown yet.` only when at least one such exercise was left out.
- **Weights are compared as stored** (pounds, and per side for each-side exercises). Don't convert or double.
- **The estimated max is never shown as a number** in this card, only through the line's shape. Joel's data has sets of 10 or more reps once RIR is added, where these formulas are least accurate (Mayhew 2008).
- **No links** to the History exercise screen: the plugin API can only link to this plugin's own screens.
- **More than 6 sessions:** show the last 6; the line uses the same 6.
- **Long lists:** show the first 8 exercises and a `Show all lifts (14)` button that reveals the rest. No paging beyond that.
- Write the best-set and note logic as pure functions on `WorkoutDetail[]` and test them without the screen.

## Read first, and only these

- `docs/tasks/35a-data-screen-weekly-hard-sets.md`
- the `src/plugins/data/` folder as fix 35a left it
- `src/ui/loading.ts` (`setText`) and `src/ui/index.ts`
- `src/plugin-api/index.ts`: `WorkoutDetail`, `Exercise`, `WorkoutSet` only
- the `### Data` section of `README.md` and the Data section of `src/app/help/helpContent.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

1. `src/plugins/data/lifts.ts`: `bestSet(sets)`, `liftRows(details)` (exercises with 2 or more sessions that have a best set, most recent first, each with up to its last 6 sessions) and `progressNote(previous, latest, exercise)`.
2. `src/plugins/data/LiftsCard.tsx` (with the small SVG line in the same file or `SparkLine.tsx` in this folder), added to `DataScreen.tsx` under the Hard sets card; styles in `data.css`.
3. README `### Data` and the Help Data section: add the sentence `It also lists each lift you've done at least twice, with its best set from each of the last few sessions.`

## Files to touch

`src/plugins/data/lifts.ts`, `src/plugins/data/lifts.test.ts`, `src/plugins/data/LiftsCard.tsx`, optionally `src/plugins/data/SparkLine.tsx`, `src/plugins/data/DataScreen.tsx`, `src/plugins/data/data.css`, `src/plugins/data/data.test.tsx`, `src/app/help/helpContent.ts`, `README.md` (the Data section only), your STATUS.md row. No new npm packages.

## Done when

- `lifts.test.ts` (made-up data): the best set is the highest estimated max, so `115 × 10 RIR 2` beats `120 × 6 RIR 2`; warm-ups, sets with no RIR and 0 lb sets are never best; a tie goes to the earlier set; notes read `Up 5 lb`, `Up 5 lb each`, `Same weight, 1 more rep`, `Same weight, 2 more reps`, `Same as last time`, `Same weight, 1 fewer rep` and `Lighter than last time` for the right inputs; an exercise done once is left out; an exercise with 8 sessions shows its last 6; rows are ordered by most recent session.
- `data.test.tsx`: the Lifts card shows names, notes and dated best sets as above, an each-side exercise reads `226 each × 10`, the body-weight line appears only when such an exercise was left out, and `Show all lifts (N)` appears only past 8 lifts and reveals the rest.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. More, then Data: under Hard sets per week there's a **Lifts** card.
2. An exercise you've done at least twice shows its sessions with dates and best sets, and a note that matches them (for example "Same weight, 1 more rep").
3. The little line rises, falls or stays flat with those sets, and fits the card in light and dark mode, upright and sideways.
4. Log a new session of one lift and finish it: that lift moves to the top with today's set added.

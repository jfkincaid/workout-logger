# Fix 19a: Start each set from last time's sets, warm-ups first

Follow-up after version 0.9.0 (Joel, at the gym, 2026-12-12, "Yes to both").
Depends on: 16a, 18f, 19, 36a (each must show `done` in STATUS.md).

Changes only the starting numbers in the entry row. No data, schema, plugin API or CSV change.

## The problem

Today the first set of an exercise starts at last time's first **working** set, and every set after that copies the set just logged (section 10). So Joel's first warm-up starts at his working weight, and he has to step it down every time.

## The design

The entry row offers the set Joel would do next, following last time's sets in order: warm-ups first, then working sets. Last time's warm-ups and working sets are matched separately, by kind, so skipping or adding a warm-up doesn't throw the working sets off.

Count what is logged in this card now: `warmNow` warm-ups and `workNow` working sets. From last time's sets (in the order the history service returns them), take `warmLast` (its warm-ups) and `workLast` (its working sets). Then the row starts with:

1. **Last time's next warm-up**, while no working set is logged yet and there is one left: `warmLast[warmNow]`, with the **Warm-up chip on** and RIR `–`.
2. Otherwise **last time's next working set**, while there is one left: `workLast[workNow]`, with the Warm-up chip off and that set's RIR.
3. Otherwise **a copy of the previous set in this card**, as today: its weight, reps and RIR, Warm-up chip off.
4. Otherwise (nothing logged now and no history) **empty**, as today.

Example: last time was `W 95×10`, `W 135×5`, `185×8 RIR 2`, `185×7 RIR 1`. Today the rows start at `W 95×10`, `W 135×5`, `185×8 RIR 2`, `185×7 RIR 1`, then copy the previous set. If Joel does only one warm-up and then logs a working set, the next row starts at `185×7 RIR 1`. If he adds a third warm-up, the row after it starts at `185×8 RIR 2`.

Choices made, so the builder doesn't have to:

- **Warm-up chip:** it starts on only for case 1. Joel can still tap it off; everything else about the chip is unchanged.
- **"Last time" line:** unchanged, working sets only.
- **Routine targets:** unchanged. A routine item has set and rep counts, no weight, so it never changes the starting numbers; `Target 3 × 8 · Set 2 of 3` still counts working sets.
- **Each-side weights and one-side reps (36a):** numbers are copied exactly as stored, as today; the labels already say "each". Nothing extra.
- **Editing or deleting a set:** the counts come from the sets logged now, so deleting a set, or changing a set between warm-up and working in the edit sheet, moves the offer back or forward to match. Editing only the numbers of the last set doesn't refresh the row, as today.
- **Swap** (only possible before any set is logged) loads the new exercise's history, so the row follows that exercise's last time.
- **Known trade-off Joel agreed to:** while there are working sets left from last time, set 2 starts at last time's set 2, not at today's set 1. If he goes heavier on set 1, he steps set 2 up himself. Once he has done as many working sets as last time, the row copies his previous set again.
- Don't change the history service. If an exercise appeared twice in last time's workout, use its sets as `lastPerformance` returns them.

## Read first, and only these

- `docs/logging-screen.md`: section 10 (the "Entry row" bullet is already updated)
- `src/app/components/ExerciseCard.tsx`
- `src/app/components/SetEntryRow.tsx`
- `src/app/components/LastTime.test.tsx`, `src/app/components/SetEntry.test.tsx`
- `src/core/model/types.ts`: `WorkoutSet` and `SetKind` only
- `src/app/help/helpContent.ts`, and step 3 of the "Log a workout" section of `README.md`

Open other files only if a check fails, and name them in the pull request. `src/integration/logScreenDexie.test.tsx` checks the prefill too; its earlier workout has one working set and no warm-ups, so it should pass unchanged. If it doesn't, read it and say why in the pull request.

## Build

### 1. The rule (`src/app/components/prefill.ts`, new)

```ts
/** Starting numbers for the next entry row; see fix 19a. */
export function nextPrefill(
  logged: readonly WorkoutSet[], // this card's sets, sorted by order
  lastTime: readonly WorkoutSet[], // last time's sets for this exercise, as lastPerformance returns them
): SetPrefill;
```

Implement the four cases above. A pure function: no core, no hooks.

### 2. `SetEntryRow.tsx`

Add `warmup: boolean` to `SetPrefill`, and start the `warmup` state from `prefill.warmup`. Nothing else changes: tapping the chip on still clears RIR, and Log set still saves `kind: 'warmup'` with RIR `null` while the chip is on.

### 3. `ExerciseCard.tsx`

Replace the `seed` lines with `nextPrefill(sets, data?.lastTime?.sets ?? [])` and pass the result as `prefill`. Change the entry row's `key` so it changes whenever the number of logged warm-ups, the number of logged working sets, or the last set's id changes (for example `` `${warmNow}:${workNow}:${last?.id ?? 'none'}` ``), so deleting a set or changing its kind refreshes the row. Keep `lastWorking` for the "Last time" line.

### 4. README and Help

- README "Log a workout" step 3: replace `and the next set starts filled in.` with `and each new set starts with last time's numbers in order, warm-ups first with Warm-up already on. After last time's sets, it copies your previous set.`
- Help (`helpContent.ts`), "Log a workout": after `Each set is saved the moment you tap.`, add ` Each new set starts with last time's numbers in order, warm-ups first.`

## Files to touch

`src/app/components/prefill.ts` (new), `src/app/components/prefill.test.ts` (new), `src/app/components/SetEntryRow.tsx`, `src/app/components/ExerciseCard.tsx`, `src/app/components/LastTime.test.tsx`, `src/app/components/SetEntry.test.tsx`, `src/app/help/helpContent.ts`, `README.md` (step 3 only), your STATUS.md row. No new npm packages.

## Done when

- `prefill.test.ts`, with last time `W 95×10`, `W 135×5`, `185×8 RIR 2`, `185×7 RIR 1`:
  - nothing logged: `95×10`, warm-up on, RIR null;
  - one warm-up logged: `135×5`, warm-up on;
  - two warm-ups logged: `185×8`, RIR 2, warm-up off;
  - two warm-ups and two working logged (`190×8 RIR 1` last): copies `190×8 RIR 1`, warm-up off;
  - one warm-up and one working logged: `185×7 RIR 1` (a skipped warm-up doesn't shift the working sets);
  - three warm-ups logged: `185×8 RIR 2` (an extra warm-up moves on to the working sets);
  - a warm-up logged after a working set doesn't bring back last time's warm-ups;
  - last time only working sets, nothing logged: its first working set, warm-up off;
  - no last time, nothing logged: all empty, warm-up off; no last time, one set logged: copies it.
- `LastTime.test.tsx`: the test "shows last time and prefills from its first working set, skipping warm-ups" now expects the new start (rename it to say so): the "Last time" line is unchanged (`185×8 RIR 2`), the row starts at `95` and `10` with the Warm-up chip pressed and RIR `–` pressed; after Log set, the saved set is a warm-up and the row starts at `185` and `8` with RIR `2` pressed and Warm-up not pressed. This changes an existing test's expectation to the new behavior; list it in the pull request.
- `SetEntry.test.tsx`: a row given `warmup: true` starts with the Warm-up chip pressed, and Log set saves `kind: 'warmup'` with RIR `null`. The existing "prefills the next set from the last one" test passes unchanged.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout and add an exercise you did last time with warm-ups. The first row shows last time's first warm-up, with **Warm-up** already on.
2. Log it: the next row shows last time's next warm-up, or the first working set (Warm-up off, with last time's RIR) once the warm-ups are done.
3. Keep logging until you've done as many working sets as last time: the next row copies the set you just did.
4. Delete your last set: the row goes back to the numbers for that set.
5. Add an exercise you've never done: the row starts empty, as before.

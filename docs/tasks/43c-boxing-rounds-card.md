# Fix 43c: Boxing rounds card

Milestone 10 follow-up (Joel, 2026-12-29: "Keep the time logging as you had originally — do the standard 3 mins"; effort per round: "Settings switch, off at first"). Design and research: `docs/data-model.md` section 4.6, "Rounds card".
Depends on: 43b, 51 (each must show `done` in STATUS.md).

## The problem

The four boxing exercises use the treadmill's card: **Min**, **Sec**, **Miles** and **Effort (0–10)**, and their pieces read as intervals. Boxing is counted in rounds, never miles, and with gloves on most rounds will be typed in after the session.

## What it looks like

On a card whose exercise has `cardioStyle: 'rounds'` (fix 43b), and only there:

```
Boxing (Pads)                         Done  ⋯
Last time (Dec 20): 6 rounds, 18:00
Total 3 rounds · 9:00
  Round 1 · 3:00
  Round 2 · 3:00 · effort 7
  Round 3 · 3:00
 Rounds      Min       Sec
 [ 1 ]      [ 3 ]     [ 00 ]
 Effort (0–10)                 ← only with the setting on
 [   ]
 [ Start ]          [ Log ]
 [ Add round ]      [ Repeat last round ]
```

The entry row shows before the first round and after **Add round**, as today; the two buttons at the bottom show once a round is logged, as today. Every other cardio card is unchanged.

## Build

### 1. Setting (`src/core/services/settingsService.ts`, `src/app/screens/SettingsScreen.tsx`)

- New core setting `rateEachRound: boolean`, default `false`, validator `typeof v === 'boolean'`, doc comment: shows Effort (0–10) on each round of a rounds card (fix 43c).
- Settings screen: a switch right after **Ask how hard each workout was**, label `Rate each boxing round`, help `Shows Effort (0–10) on each round of a boxing card. Your rating after Finish stays the main number.`

### 2. Service: log several rounds at once (`src/core/services/workoutService.ts`)

Add, next to `logPiece`:

```ts
/** Logs `count` copies of the same piece (1 to 30) in one save, in order. Same rules as `logPiece`. */
logPieces(workoutExerciseId: Id, input: PieceInput, count: number): Promise<CardioPiece[]>;
```

It checks `count` is a whole number from 1 to 30 (`ValidationError` otherwise), then does what `logPiece` does, `count` times, inside one `commit`: same checks, consecutive `order`s, the same `completedAt`, one `piece.logged` event per piece, and it begins a not-started workout and ends a pause exactly as `logPiece` does. Reuse `logPiece`'s inner steps; don't copy them. `logPiece` itself is unchanged.

### 3. Entry row (`src/app/components/PieceEntryRow.tsx`, `src/app/components/prefill.ts`)

- New props `rounds?: boolean` and `showEffort?: boolean` (default `true`, so other cardio cards are unchanged). `onLog` gains a second argument, `count: number` (always 1 when `rounds` is off).
- With `rounds`: a **Rounds** box first (name and label `Rounds`, whole numbers 1 to 30, starts at 1, numeric keyboard), then **Min** and **Sec**, the three on one row; no **Miles** box and `distance` always `null`. **Effort (0–10)** shows only when `showEffort`; when it is hidden, `effort` is saved as `null`. **Log** stays grey while Rounds is empty or outside 1 to 30.
- The Rounds box is hidden while the timer runs. **Start** times one round whatever the Rounds box says; the timer is otherwise unchanged.
- `cardioPrefill` gains an optional third argument, `defaultSeconds`, used for `seconds` when there is nothing to copy (first time ever). The card passes `180` for a rounds card, so the boxes open at **3** and **00**; after that they fill in from the last round or last time, as now.

### 4. List, totals and last time (`src/app/components/PieceList.tsx`, `ExerciseCard.tsx`, `DoneCard.tsx`)

- `PieceList` gains `rounds?: boolean`. With it, each row reads `Round 1 · 3:00 · effort 7` (the round number, then `pieceText` as now), the row's button label starts `Round 1` instead of `Interval 1`, and the total reads `Total 3 rounds · 9:00` (shown from two rounds, as now).
- Add `roundsText(pieces)` in `PieceList.tsx`: `1 round · 3:00` or `3 rounds · 9:00`. `DoneCard` uses it for a rounds exercise; other cardio keeps `totalsText`.
- `cardioLastTimeText` gains a `rounds` flag: `Last time (Dec 20): 6 rounds, 18:00`, and `1 round, 3:00` for one.
- `ExerciseCard`, for a rounds exercise: pass `rounds` and the setting to `PieceEntryRow` and `PieceList`; read `rateEachRound` with the card's other data; **Add round** in place of **Add interval**; **Repeat last round** (calls `repeatPieces(id, 1)`, shown from the first round) in place of **Repeat last 2**; when `count` is more than 1, call `logPieces`, otherwise `logPiece`.

### 5. Edit sheet and workout detail (`PieceEditSheet.tsx`, `src/app/screens/WorkoutDetailScreen.tsx`)

- `PieceEditSheet` gains `rounds?: boolean` and `showEffort?: boolean`: for a round there is no **Miles** box, and **Effort (0–10)** shows when the setting is on or the round already has an effort (so it can be cleared). Its title says `Round N` where it says the piece's number today, if it does.
- Workout detail passes `rounds` to `PieceList` for a rounds exercise, so past boxing reads in rounds too.

### 6. Help and README (`src/app/help/helpContent.ts`, `README.md` `### Cardio`)

Same words in both. In the **Cardio** section:

- Rename the heading `Add intervals or rounds` to `Add intervals`, and its second item to: `Tap **Repeat last 2** to add your last two pieces again.`
- Replace the `Boxing` heading and its list with this heading, steps and list, word for word:

Heading: `Log boxing rounds`

Steps:
1. `**Log** tab: tap **Add exercise**, tap **Cardio**, then pick a boxing exercise, like **Boxing (Pads)**.`
2. `On its card, type **Rounds**, then each round's **Min** and **Sec**. The time starts at 3:00, then fills in from your last round.`
3. `Tap **Log**. The card lists Round 1, Round 2 and so on, with the total time worked.`

List:
- `**Add round** opens the boxes for one more round. **Repeat last round** adds a copy of your last round.`
- `To time a round, tap **Start** at the bell and **Stop** when the round ends. Leave out the rest between rounds, so the total is time worked.`
- `To rate each round, tap **More**, **Settings**, then turn on **Rate each boxing round**. Your rating after **Finish** stays the main number.`
- `**Boxing (Sparring)** keeps sparring apart from bag and pad work.`

If a test quotes the old words, update it and say so in the pull request.

### 7. Browser test (`e2e/workout.e2e.ts`)

One new test next to `log a cardio workout`: add **Boxing (Pads)**, type Rounds `3` (Min and Sec already read 3 and 00), tap **Log**: `Total 3 rounds · 9:00` shows, no **Miles** and no **Effort (0–10)** box is on the card, and **Repeat last round** adds `Round 4`.

## Read first, and only these

- `docs/data-model.md` section 4.6, "Rounds card"
- `src/core/services/settingsService.ts`, `settingsService.test.ts`, `src/app/screens/SettingsScreen.tsx` (the `askSessionEffort` row)
- `src/core/services/workoutService.ts` (the `logPiece` and `repeatPieces` parts), `services.test.ts` (the piece tests)
- `src/app/components/PieceEntryRow.tsx`, `prefill.ts`, `prefill.test.ts`, `PieceList.tsx`, `PieceEditSheet.tsx`, `PieceEditSheet.test.tsx`, `ExerciseCard.tsx`, `CardioCard.test.tsx`, `DoneCard.tsx`
- `src/app/screens/WorkoutDetailScreen.tsx` (the cardio lines)
- The Cardio section of `README.md` and of `src/app/help/helpContent.ts`
- `e2e/workout.e2e.ts`, `e2e/helpers.ts`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

The files above (not the docs), plus `src/ui/styles/components.css` only if the three boxes need a rule to sit on one row; your STATUS.md row. No data shape change, no new npm packages.

## Done when

- `settingsService.test.ts`: `rateEachRound` defaults to `false` and refuses a non-boolean.
- `services.test.ts`: `logPieces` with 3 logs three pieces with orders after the existing ones and one `piece.logged` each; 0, 31 and 1.5 are refused and change nothing; on a strength exercise it is refused as `logPiece` is; it begins a not-started workout.
- `prefill.test.ts`: with nothing to copy and `defaultSeconds` 180, seconds is 180; with a last round or last time, those win.
- `CardioCard.test.tsx`: on a rounds card there is no Miles box and no Effort box; with `rateEachRound` on, Effort shows; Rounds 3 then Log gives three rounds and `Total 3 rounds · 9:00`; Rounds 0 or 31 keeps Log grey; **Add round** and **Repeat last round** work; a treadmill card still shows Miles, Effort, **Add interval** and **Repeat last 2** exactly as before.
- `PieceEditSheet.test.tsx`: a round has no Miles box; Effort shows only with the setting on or an existing effort.
- The new browser test passes in CI's "Browser tests" job, and the existing ones still pass.
- Help and README say the same words. No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout, tap **Add exercise**, **Cardio**, then **Boxing (Pads)**: the card shows **Rounds**, **Min** and **Sec** (3 and 00), with no Miles and no Effort box.
2. Type 6 in **Rounds** and tap **Log**: six rounds show, with `Total 6 rounds · 18:00`.
3. Tap **Repeat last round**: Round 7 appears. Tap Round 7 and delete it.
4. Add **Walk (Treadmill)**: its card still shows Miles, Speed, Incline and Effort.
5. **More**, **Settings**: turn on **Rate each boxing round**. Back on the boxing card, tap **Add round**: an **Effort (0–10)** box shows. Turn the setting off again if you like.
6. Open **Help**, **Cardio**: "Log boxing rounds" shows the new steps. Discard this test workout.

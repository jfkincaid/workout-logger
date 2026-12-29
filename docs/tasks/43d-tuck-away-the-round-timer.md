# Fix 43d: Tuck away the timer on boxing cards

Milestone 10 follow-up (Joel, 2026-12-29, "Tuck the timer away"). Design: `docs/data-model.md` section 4.6, "Rounds card".
Depends on: 43c (must show `done` in STATUS.md).

## The problem

On a boxing card (an exercise with `cardioStyle: 'rounds'`), **Start** sits right beside **Log**, the same size, so it reads as the way to begin and is easy to tap by mistake. Joel did, and got rounds of 0:02, 0:01 and 0:13 marked "timed". Then **Next** ends a round and starts the next one at once, so the rest between rounds is counted as round time, which is wrong for boxing (section 4.6: the total is time worked). Most boxing is typed in after the session, so **Log** should be the one obvious button.

## What it looks like

On a rounds card only; every other cardio card is unchanged:

```
 Rounds      Min       Sec
 [ 1 ]      [ 3 ]     [ 00 ]
 [              Log              ]
            Time a round
```

and while a round is timed:

```
             2:41
 [             Stop              ]
            [ Cancel ]
```

## Build

### 1. Entry row (`src/app/components/PieceEntryRow.tsx`)

When `rounds` is on and the timer isn't running:

- The actions row holds **Log** alone, the primary button, full width of the row.
- Under it, a text link button (`<button type="button">`, not a `Button`) reading `Time a round`, centred, blue like the routine list's **Edit** (`.routine-list__edit`), at least 44 px tall to tap, with a visible focus ring. It calls `onStart` and is disabled exactly when **Start** would be (`startDisabled || saving`). `startNote` still shows under it.
- There is no **Start** button.

Cards without `rounds` keep **Start** and **Log** side by side as now.

### 2. Timer (`src/app/components/CardioTimer.tsx`)

New prop `showNext?: boolean`, default `true`. When `false`, there is no **Next** button and **Stop** fills the row. `PieceEntryRow` passes `showNext={!rounds}`. Stop, Cancel, the clock and everything the timer saves are unchanged.

### 3. Styles (`src/ui/styles/components.css`)

Only what the two changes above need: the single **Log** button filling the actions row, and the link button's look (reuse the `.routine-list__edit` colour; no underline unless the other links have one). Check light and dark mode and 320 px wide.

### 4. Help and README (`src/app/help/helpContent.ts`, `README.md` `### Cardio`)

Joel asked (2026-12-29) for a fuller boxing entry that explains the ways to enter boxing data and the pros and cons of each. Same words in both files. In the **Cardio** section, replace the **Log boxing rounds** heading and everything under it with these three headings, word for word (steps are numbered steps; lists are bullet lists, as the other Help sections use). **Let the app time it** stays as it is: it describes the other cardio cards.

Heading: `Log boxing rounds`

Steps:
1. `**Log** tab: tap **Add exercise**, tap **Cardio**, then pick a boxing exercise, like **Boxing (Pads)**.`
2. `On its card, type **Rounds**, then each round's **Min** and **Sec**. The time starts at 3:00, then fills in from your last round.`
3. `Tap **Log**. The card lists Round 1, Round 2 and so on, with the total time worked.`

List:
- `**Add round** opens the boxes for one more round. **Repeat last round** adds a copy of your last round.`
- `**Boxing (Sparring)** keeps sparring apart from bag and pad work.`

Heading: `Time a round`

Steps:
1. `On the boxing card, tap **Time a round** under **Log** at the bell.`
2. `Tap **Stop** when the round ends. The rest between rounds stays out, so the total is time worked.`
3. `For the next round, tap **Add round**, then **Time a round** again.`

List:
- `**Cancel** under the clock throws that round away.`
- `Forgot to tap **Stop**? Tap the round in the list to fix its time.`

Heading: `Choose how to log boxing`

List:
- `**Type all rounds after the session:** quickest, with no phone in your gloves. Each round keeps the time you typed it, so it can't be lined up with heart rate from your watch.`
- `**Type each round during the rest:** keeps a running count, but a one-minute rest is short with gloves on.`
- `**Time each round:** saves when each round started and ended, so the CSV export can line rounds up with your watch's heart rate and show your rest. It means touching the phone at every bell.`
- `**Rate each round:** turn on **Rate each boxing round** in **More**, **Settings**. It shows how hard rounds got as you tired, but studies haven't tested it as a measure of training load, and ratings given later from memory are weaker.`
- `**Rate the whole session:** the 0 to 10 question after **Finish**. This is the measure research supports for boxing, so answer it even if you skip the rest.`

If a Help test quotes the old words or counts headings, update it and say so in the pull request.

### 5. Tests

- `src/app/components/CardioCard.test.tsx`: a rounds card has **Log** and **Time a round** and no button named **Start**; tapping **Time a round** starts the timer, which shows **Stop** and **Cancel** and no **Next**; **Stop** logs one timed round. A treadmill card still has **Start** and **Log**, and its timer still has **Next**.
- `src/app/components/CardioTimer.test.tsx`: with `showNext={false}` there is no **Next** button.
- `e2e/workout.e2e.ts`, in the existing `log boxing rounds` test: the card has no **Start** button and has **Time a round**.

## Read first, and only these

- `docs/data-model.md` section 4.6, "Rounds card"
- `src/app/components/PieceEntryRow.tsx`, `CardioTimer.tsx`, `CardioTimer.test.tsx`, `CardioCard.test.tsx`
- The `.set-entry__actions`, `.cardio-timer` and `.routine-list__edit` rules in `src/ui/styles/components.css`
- The Cardio section of `README.md` and of `src/app/help/helpContent.ts`, and the Help test file if one checks its words
- `e2e/workout.e2e.ts` (the `log boxing rounds` test)

Open other files only if a check fails, and name them in the pull request.

## Files to touch

The files above (not the docs), and your STATUS.md row. No data, service or CSV change; no new npm packages.

## Done when

- The tests in step 5 pass; no test is skipped or deleted.
- Help and README say the same words.
- `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout and add **Boxing (Sparring)**: the card shows **Rounds**, **Min**, **Sec**, one wide **Log** button, and **Time a round** under it. There is no **Start** button.
2. Tap **Log**: Round 1 · 3:00 shows, not marked timed.
3. Tap **Add round**, then **Time a round**: a clock runs with **Stop** and **Cancel**, and no **Next**. Tap **Stop**: Round 2 shows, marked timed.
4. Add **Walk (Treadmill)**: its card still has **Start** beside **Log**, and its timer still has **Next**.
5. Open **Help**, **Cardio**: **Log boxing rounds**, **Time a round** and **Choose how to log boxing** show the new words. Discard this test workout.

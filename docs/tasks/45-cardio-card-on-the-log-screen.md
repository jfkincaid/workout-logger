# Task 45: Cardio card on the Log screen

Milestone 10, cardio. Design: `docs/data-model.md` section 4.6 and `docs/logging-screen.md` section 10 (its Cardio bullet).
Depends on: 44.

When a cardio exercise is on the active workout, its card logs time instead of sets: one block, or intervals if you want them. Nothing about strength cards changes. No new npm packages.

## The design (Joel, 2026-12-27: blocks and intervals, "If you never tap Add interval, you never see it")

The card keeps the same header, ⋯ menu (minus **Rest time**, which is hidden for cardio), note and **Done** button as a strength card. Its body:

1. **Last time line**, like strength's: `Last time (Dec 20): 30:00 · 2.1 mi` for one piece; `Last time (Dec 20): 10 intervals, 25:00 · 1.8 mi` for more (totals summed; distance left out when none was logged); `First time` when none.
2. **Entry row** (open until the first piece is logged):
   - **Min** and **Sec** number boxes (`inputMode="numeric"`; Sec may be blank = 0, 0 to 59). Min may be blank only if Sec isn't, so 0:30 works.
   - **Miles** (`inputMode="decimal"`, optional).
   - One box per entry in the exercise's `cardioSettings`, in that order: **Speed** (`mph`, decimal), **Incline** (`%`, decimal, may be negative), **Level** (decimal). No `cardioSettings`, no boxes.
   - **Effort** (`0–10`, numeric, optional). Once a number is typed, its words show under it in muted text from `effortText` in `src/ui/effort.ts` (`7 · Very hard`).
   - **Log** button, disabled until the time is above 0 and every filled box is in range; disabled while saving (as fix 16a did for sets).
   - Lay the boxes out in two rows that fit 320 px: time and miles on the first, settings and effort on the second. Reuse `NumberField` from `src/ui`.
3. **Logged pieces**, one row each: `2:00 · 0.15 mi · 6.0 mph · 2% · effort 8` (leave out what's null; `level 7` for level). With two or more, a bold total row first: `Total 25:00 · 1.8 mi`. Times as `m:ss`, or `h:mm:ss` from an hour.
4. After the first piece, the entry row folds away and two buttons show under the list:
   - **Add interval** opens the entry row again.
   - **Repeat last 2** (only once two or more pieces are logged) calls `repeatPieces(id, 2)`, for example to add another round of 2 min hard, 1 min easy in one tap.

So a steady block is: type 30 and 2.1, tap Log, tap Done. A user who never taps Add interval never sees more.

**Prefill** (like fix 19a, in a new `cardioPrefill` next to `nextPrefill` in `prefill.ts`): the next entry starts with last time's piece at the same position (piece 1 for the first entry, piece 2 for the second, and so on), every field copied; past the end of last time's pieces, a copy of the piece just logged in this card; with neither, all blank.

Other rules:

- Logging a piece starts no rest timer (task 44's events see to it); there is nothing to add here.
- The card's Remove asks first when pieces are logged: `Its 3 logged intervals are deleted too.` (`interval is` for one).
- The Done card's one-line summary (`DoneCard.tsx`) reads `30:00 · 2.1 mi`, or `No time logged`.
- Cards and `DoneCard` refresh on `piece.logged`, `piece.edited` and `piece.deleted` too.
- The 12-hour "Finish" (`finishStale` in `LogScreen.tsx`) uses the latest `completedAt` among sets **and** pieces.
- Tapping a logged piece does nothing yet (task 46 adds editing).

## Read first, and only these

- `docs/logging-screen.md`: section 10 (its last bullet, Cardio, is new)
- `docs/data-model.md`: section 4.6
- `src/app/components/ExerciseCard.tsx`, `SetEntryRow.tsx`, `SetList.tsx`, `DoneCard.tsx`, `ExerciseCardMenu.tsx`, `prefill.ts`, `prefill.test.ts`
- `src/app/components/SetEntry.test.tsx`, `src/app/components/LastTime.test.tsx` (to see how a card is tested)
- `src/app/screens/LogScreen.tsx` (only `finishStale` and where cards are rendered)
- `src/ui/NumberField.tsx`, `src/ui/effort.ts`, `src/ui/index.ts`, `src/ui/styles/components.css`
- `src/app/help/helpContent.ts`, and the "User guide" in `README.md`
- `e2e/workout.e2e.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

1. `src/app/components/PieceEntryRow.tsx` (new) and `PieceList.tsx` (new), with `pieceText(piece)` and `durationText(seconds)` exported for tests.
2. `ExerciseCard.tsx`: when `exercise?.type === 'cardio'`, render the cardio body above instead of the set list and set entry row; hide Rest time in the menu (a prop on `ExerciseCardMenu`); remove confirmation counts pieces.
3. `prefill.ts`: `cardioPrefill(logged, lastTime)`.
4. `DoneCard.tsx`, `LogScreen.tsx` as above.
5. README and Help, kept the same: a new section **Cardio**, placed after the section on logging sets, saying: `Cardio exercises, like Walk (Treadmill), log time instead of sets. Type the minutes, and if you like the miles, a machine setting and how hard it felt from 0 to 10, then tap Log. For intervals, tap Add interval after the first piece, or Repeat last 2 to add another round. The app doesn't show machine calories: studies of elliptical trainers found their readouts often run high.` In README `### Cardio`; in `helpContent.ts` a section with `title: 'Cardio'` (update a section-count test if there is one and say so).

## Files to touch

`src/app/components/ExerciseCard.tsx`, `ExerciseCardMenu.tsx`, `DoneCard.tsx`, `prefill.ts`, `prefill.test.ts`, `PieceEntryRow.tsx` (new), `PieceList.tsx` (new), `CardioCard.test.tsx` (new); `src/app/screens/LogScreen.tsx`; `src/ui/styles/components.css` (only if the rows need shared styles); `src/app/help/helpContent.ts`, `README.md` (the new section); `e2e/workout.e2e.ts`; your STATUS.md row. No new npm packages.

## Done when

- `CardioCard.test.tsx` (fake core, made-up data): a cardio card shows the entry row with Min, Sec, Miles and Effort, and Speed and Incline only when the exercise lists them; Log is disabled at 0:00 and with an out-of-range box; logging 30 min, 2.1 mi calls `logPiece` with `seconds: 1800, distance: 2.1`; after it, the entry row is folded and Add interval shows, Repeat last 2 doesn't; after a second piece, Repeat last 2 calls `repeatPieces(id, 2)`; the total row appears with two pieces; a strength card on the same screen is unchanged; Rest time isn't in a cardio card's menu; the effort words show for 7.
- `prefill.test.ts`: `cardioPrefill` follows last time by position, then copies the piece just logged, then blank.
- `LastTime`-style tests for one piece, ten pieces and no distance.
- `e2e/workout.e2e.ts`: start a workout, add Walk (Treadmill), log 20 min at 3 mph, tap Done, finish: the workout appears in History. Uses web-first waits only.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green. (In a cloud session, leave `npm run e2e` to CI, as CLAUDE.md says.)

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout and add Walk (Treadmill). Type 30 in Min, 1.5 in Miles, 3 in Speed, 5 in Incline, 4 in Effort (the words `4 · Somewhat hard` show), tap Log, then Done. No rest timer starts.
2. Add Bike (Stationary): only Level shows, not Speed or Incline. Log 2 min at level 10, effort 8, then Add interval and 1 min at level 4, effort 3. Tap Repeat last 2 twice: six intervals and a Total row of 9:00.
3. Light and dark mode, portrait: the boxes fit with no sideways scroll.
4. Finish the workout, then start another and add Walk (Treadmill): the last time line shows 30:00 · 1.5 mi and the boxes start at 30, 1.5, 3 and 5.

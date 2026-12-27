# Task 51: Start, Stop and Next on the cardio card

Milestone 10, cardio. Design: `docs/logging-screen.md` section 10 (its Cardio bullet) and `docs/data-model.md` section 4.6, "Timer".
Depends on: 50.

Adds the timer buttons to task 45's cardio card. Typing minutes still works exactly as before; the timer is optional. No new npm packages.

## The design (Joel, 2026-12-27, "Write the plan")

- The cardio entry row gains a **Start** button beside **Log**. Tapping it calls `startCardioTimer`.
- While the timer runs, the Min and Sec boxes are replaced by a large clock counting up (`0:00`, `12:34`, `1:02:03`), worked out from the card's `timerStartedAt` each second, so it is right after the phone locks or the app reopens. Miles, the settings and Effort stay editable, so speed and incline can be set before Stop. Under the clock: **Stop** (primary), **Next**, and a small **Cancel**.
- **Stop** calls `stopCardioTimer` with the boxes' extras, then opens task 46's `PieceEditSheet` for the new piece so miles, settings and effort can be added or fixed. Closing the sheet keeps the piece as logged.
- **Next** calls `stopCardioTimer` with `next: true`: the piece is logged, the clock starts again at 0:00, and the extra boxes refill with `cardioPrefill` for the next position. No sheet, so intervals flow. The new pieces show in the list as they are logged.
- **Cancel** asks first (`Discard this timer?`, `It hasn't been saved.`, confirm `Discard`, destructive), then calls `cancelCardioTimer`.
- Only one timer runs in a workout. On other cardio cards, Start is disabled with the muted line `A timer is running on Walk (Treadmill).` (that card's exercise name).
- When the workout is paused, the running card shows its piece logged (task 50 stops the timer); Start is disabled while paused.
- The clock is an `aria-live="off"` element with an accessible label like `Timer 12 minutes 34 seconds`, updated once a second without moving the layout. It uses the app's clock helper if there is one (`src/core/model/time.ts`), so tests can use a fake clock.
- A timed piece's row shows a small `timed` tag after its numbers.
- Logging a piece still starts no rest timer.
- Help and README, in the Cardio section: `Or tap Start when you begin and Stop when you finish, and the app times it. For intervals, tap Next to start the next one straight away. The timer keeps the right time if the phone locks, but can't alert you on the lock screen.`

## Read first, and only these

- `docs/logging-screen.md`: section 10 (its Cardio bullet)
- `docs/ios-and-pwa.md`: section 7 (what a home screen web app can't do while locked)
- `src/app/components/ExerciseCard.tsx`, `PieceEntryRow.tsx`, `PieceList.tsx`, `PieceEditSheet.tsx`, `prefill.ts`
- `src/app/components/CardioCard.test.tsx`
- `src/core/services/workoutService.ts` (only the timer methods' signatures and doc comments)
- `src/core/model/time.ts`
- `src/ui/ConfirmDialog.tsx`, `src/ui/styles/components.css`
- `src/app/help/helpContent.ts`, and the Cardio section of `README.md`
- `e2e/workout.e2e.ts`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

`src/app/components/ExerciseCard.tsx`, `PieceEntryRow.tsx`, `PieceList.tsx`, `CardioTimer.tsx` (new), `CardioTimer.test.tsx` (new), `CardioCard.test.tsx`; `src/ui/styles/components.css` (only if needed); `src/app/help/helpContent.ts`, `README.md` (the Cardio section); `e2e/workout.e2e.ts`; your STATUS.md row. No new npm packages.

## Done when

- `CardioTimer.test.tsx` (fake clock): Start calls the service and shows `0:00`; after 75 s it shows `1:15`; a card rendered with a `timerStartedAt` 10 minutes ago shows `10:00` at once (reopen after a lock); Stop passes the typed speed and incline, then opens the edit sheet; Next passes `next: true`, opens no sheet and shows `0:00` again; Cancel asks and only Discard calls the service; a second cardio card's Start is disabled with the line naming the first; the timed tag shows on a timed piece only.
- `CardioCard.test.tsx`: typing minutes and tapping Log still works as in task 45.
- `e2e/workout.e2e.ts`: add Walk (Treadmill), tap Start, wait with a web-first assertion until the clock reads `0:02`, tap Stop, close the sheet: one piece of at least 2 seconds is listed. No `waitForTimeout`.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Add Walk (Treadmill), type speed 3 and incline 5, tap Start. Lock the phone for a minute, unlock: the clock shows about the right time.
2. Tap Stop: the sheet opens with speed 3 and incline 5; add 0.1 miles and effort 4, Save. The row has the `timed` tag.
3. Add Bike (Stationary), tap Start, then Next three times about 30 seconds apart, then Stop: four pieces whose times add up to the whole run.
4. Start a timer and tap Pause workout in the header menu: the piece is saved and the clock stops.
5. Light and dark mode, portrait: the clock and buttons fit with no sideways scroll.

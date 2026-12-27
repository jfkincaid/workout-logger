# Task 46: Edit and delete cardio pieces, and cardio on workout detail

Milestone 10, cardio. Design: `docs/logging-screen.md` section 10 (its Cardio bullet).
Depends on: 45.

Lets a logged piece be fixed or deleted during a workout and afterward, and shows cardio on a finished workout's page. No new npm packages.

## Build

1. **`src/app/components/PieceEditSheet.tsx` (new)**, modeled on `SetEditSheet.tsx` and using the shared `Sheet`: the same boxes as the entry row (Min, Sec, Miles, the exercise's settings, Effort, each starting at the piece's values), **Save**, **Delete** (asks first: `Delete this interval?`, confirm `Delete`, destructive) and **Cancel**. Save is disabled while any box is out of range or the time is 0. If the piece has a value for a setting the exercise no longer lists (its `cardioSettings` were changed in task 47's editor), show that box too, so nothing is hidden or lost.
2. **Active workout:** in task 45's `PieceList`, tapping a piece row opens the sheet; Save calls `editPiece` with only the changed fields; Delete calls `deletePiece`. Each row is a button with an accessible name like `Interval 2, 1:00, effort 3`.
3. **Workout detail** (`src/app/screens/WorkoutDetailScreen.tsx`): a cardio exercise shows its pieces with the same `PieceList` (total row included) instead of sets. In edit mode, rows open the same sheet (calls go to the same service methods, which emit `workout.edited` on a finished workout), and an **Add interval** button logs a new piece with the entry row from task 45. The screen refreshes on the `piece.*` events too.

## Read first, and only these

- `docs/logging-screen.md`: section 10 (its Cardio bullet)
- `src/app/components/SetEditSheet.tsx`, `SetList.tsx`, `src/app/components/SetManage.test.tsx`
- `src/app/components/PieceList.tsx`, `PieceEntryRow.tsx`, `ExerciseCard.tsx` (from task 45)
- `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`
- `src/ui/Sheet.tsx`, `src/ui/ConfirmDialog.tsx`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

`src/app/components/PieceEditSheet.tsx` (new), `PieceEditSheet.test.tsx` (new), `PieceList.tsx`, `ExerciseCard.tsx`; `src/app/screens/WorkoutDetailScreen.tsx`, `WorkoutDetail.test.tsx`; your STATUS.md row. No new npm packages.

## Done when

- `PieceEditSheet.test.tsx`: opens with the piece's values; changing only Effort calls `editPiece` with `{ effort }` and nothing else; Save is disabled at 0:00 and with incline 41; Delete asks, and only Yes calls `deletePiece`; a stored speed shows even when the exercise lists only Level.
- `WorkoutDetail.test.tsx`: a finished workout with a cardio exercise shows its pieces and total and no set rows; in edit mode, editing a piece and Add interval each call the service; a strength exercise's display is unchanged.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. During a workout, log two intervals on Bike (Stationary), tap the second, change its effort and Save: the row shows the new effort. Tap it again and Delete: one row is left.
2. Finish, open the workout from History: the bike shows its interval and total. Tap Edit, change the time, Done: the total changes.

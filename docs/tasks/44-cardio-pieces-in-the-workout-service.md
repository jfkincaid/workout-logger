# Task 44: Cardio pieces in the workout and history services

Milestone 10, cardio. Design: `docs/data-model.md` section 4.6.
Depends on: 42, 43.

Service, event and history-query changes only; no screen change (task 45 adds the screen). No new npm packages.

## Build

### 1. Events (`src/core/events/types.ts`)

```ts
  'piece.logged': { workoutId: Id; workoutExerciseId: Id; piece: Readonly<CardioPiece> };
  'piece.edited': { workoutId: Id; workoutExerciseId: Id; before: Readonly<CardioPiece>; after: Readonly<CardioPiece> };
  'piece.deleted': { workoutId: Id; workoutExerciseId: Id; piece: Readonly<CardioPiece> };
```

They are separate from the `set.*` events on purpose: the rest timer listens to `set.logged`, and logging an interval must not start a rest. Make sure the plugin API's event names pick them up (if `EventsApi` lists names by hand, add them) and add a CHANGELOG line (not breaking; `PLUGIN_API_VERSION` stays 1).

### 2. Workout service (`src/core/services/workoutService.ts`)

```ts
export interface PieceInput {
  seconds: number;
  distance: number | null;
  speed: number | null;
  incline: number | null;
  level: number | null;
  effort: number | null;
}
export type PieceEdit = Partial<PieceInput> & { completedAt?: IsoDateTime };
```

- `logPiece(workoutExerciseId, input): Promise<CardioPiece>`: the exercise must be `type: 'cardio'` (else `ValidationError`); every field checked with the task 42 helpers (`ValidationError` names the field); `distanceUnit: 'mi'`; `order` = the number of pieces so far; `completedAt` and `createdAt` = now. Appends to the workout exercise's `pieces` and saves it in one transaction, then emits `piece.logged`. Works on an in-progress workout, and on a finished one (then also emits `workout.edited`), like `logSet` today.
- `editPiece(workoutExerciseId, pieceId, changes)`: checks the same way, sets `updatedAt`, never changes `createdAt`; emits `piece.edited` (and `workout.edited` when finished).
- `deletePiece(workoutExerciseId, pieceId)`: removes it, renumbers `order` from 0, and removes the `pieces` key when none are left; emits `piece.deleted` (and `workout.edited` when finished).
- `repeatPieces(workoutExerciseId, count: number): Promise<CardioPiece[]>`: copies the last `count` pieces (1 or more, at most the number logged, else `ValidationError`) as new pieces in the same order, with new ids, `effort` and the other numbers copied, and `completedAt` and `createdAt` = now. One transaction; one `piece.logged` per new piece, in order.
- `logSet` on a cardio exercise throws `ValidationError` (`Cardio exercises log time, not sets`).
- `swapExercise` stays allowed only while the workout exercise has no sets **and no pieces** (`SwapNotAllowed`); swapping between a strength and a cardio exercise is fine while it's empty.
- `removeExercise` removes its pieces with it (they live on the row, so nothing extra to delete).
- `actualOrder` (`src/core/services/actualOrder.ts`): an exercise's "first done" time is the earliest `createdAt` among its sets **and** pieces. Update the doc comment and its test.

Use the repository's existing `getWorkoutExercise`/`putWorkoutExercise` (or whatever the service already uses to save a workout exercise); add no repository method.

### 3. History service (`src/core/services/historyService.ts`) and plugin API

- `WorkoutSummary` gains `cardioSeconds: number` (sum of `seconds` over every piece in the workout; 0 when none). TypeScript will point to each test fake that builds a `WorkoutSummary`; add `cardioSeconds: 0` there (test files only) and list them in the pull request.
- `ExercisePerformance` gains `pieces: ReadonlyArray<Readonly<CardioPiece>>` (by order; `[]` for strength). `lastPerformance` returns the latest earlier workout where that exercise has sets **or** pieces. Test fakes that build an `ExercisePerformance` get `pieces: []` the same way.
- New `piecesForExercise(exerciseId, opts?: { from?: LocalDate; to?: LocalDate; limit?: number }): Promise<PieceWithContext[]>`, with `PieceWithContext = { piece; workoutExerciseId; workout }`, finished workouts only, newest first (by `completedAt`, then `order` descending), like `setsForExercise`.
- CHANGELOG line for these three (not breaking; version stays 1).

`WorkoutDetail` needs no change: pieces arrive on `workoutExercise.pieces`.

## Read first, and only these

- `docs/data-model.md`: section 4.6
- `docs/plugin-api.md`: section 5.1 (`HistoryQuery`, events) and 5.4 (changelog rule)
- `src/core/model/types.ts`, `src/core/model/validation.ts`
- `src/core/events/types.ts`
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/core/services/actualOrder.ts`, `src/core/services/actualOrder.test.ts`, `src/core/services/errors.ts`
- `src/core/services/historyService.ts`, `src/core/services/historyService.test.ts`
- `src/integration/workoutServiceDexie.test.ts`
- `src/plugin-api/index.ts`, `src/plugin-api/CHANGELOG.md`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

The files above (not the docs), plus test files TypeScript names for `cardioSeconds`; your STATUS.md row. No new npm packages.

## Done when

- `services.test.ts`: log a block (one piece) and three intervals; each field's range is refused with the field named; `logPiece` on a strength exercise and `logSet` on a cardio one are refused; edit keeps `createdAt` and changes `updatedAt`; delete renumbers and removes the key at zero; `repeatPieces(id, 2)` after pieces A, B adds copies of A then B with new ids and two `piece.logged` events in order; `repeatPieces` with 0 or more than logged is refused; swap is refused once a piece exists; on a finished workout each change also emits `workout.edited`; no `set.logged` is sent for a piece.
- `actualOrder.test.ts`: a cardio exercise done first sorts first.
- `historyService.test.ts`: `cardioSeconds` sums pieces and is 0 without; `lastPerformance` finds an earlier cardio session and returns its pieces with `sets: []`; `piecesForExercise` is newest first, leaves in-progress workouts out, and respects `limit` and the dates.
- `workoutServiceDexie.test.ts`: log, repeat, edit and delete pieces on Dexie (fake-indexeddb) inside a real workout, finish it, and read it back through `getWorkout` with the pieces in order.
- The rest timer test still passes unchanged (a piece never starts a rest).
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check

None: nothing on screen changes. Say so in the pull request.

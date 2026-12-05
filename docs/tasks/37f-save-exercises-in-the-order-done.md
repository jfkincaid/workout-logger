# Task 37f: Save exercises in the order you did them

Milestone 9: iPhone polish and version 1.0
Depends on: 18a, 31, 37c (each must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-05), not a fix. It is numbered 37f so it is built after tasks 37c, 37d and 37e and before task 38, without renumbering tasks 38 to 41.

## The problem

A workout's exercises are saved in the order they were planned: the routine's order, or the order they were added, changed only by Move up and Move down. When the gym's equipment forces a different order (the bench is taken, so rows come first), History, the workout's detail and the CSV export still show the planned order, not what Joel did.

The real order is worth keeping. Research on exercise order (Simão and colleagues' 2012 review in *Sports Medicine*) finds that an exercise done later in a session usually gets fewer reps at the same weight. So the true order helps read the numbers later; a planned order that wasn't followed misleads.

## The design

- When a workout is finished, its exercises' saved `order` is rewritten to the order they were **actually done**: by the time of each exercise's **first logged set**, earliest first.
  - "Time" is the set's `createdAt`, set once when the set is logged and never changed by edits (the CSV's `logged_at`). Not `completedAt`, which can be edited.
  - Two exercises whose first sets have the same `createdAt` keep their planned order.
  - Exercises with **no sets** go after the ones with sets, in their planned order.
- It happens **once, inside the finish itself**, so it covers both ways a workout is finished: the Finish button and the 12-hour "finish stale workout" dialog. Nothing extra to tap, and it works whether or not Done (task 37c) was used.
- **During the workout nothing changes.** The planned order stays as it is, so Move up, Move down and Done work as they do today.
- **Past workouts are left alone.** Only workouts finished after this task get the actual order. Editing a finished workout later (task 34) never reorders it.
- **"Save changes to this routine?" (task 31) still compares the routine with the planned order**, as it stands at Finish, including any Move up or Move down Joel made. So a reorder he made on purpose still asks; an order forced by equipment doesn't. If he answers Save, the routine gets the **planned** order too, never the actual one.
- No new buttons, settings or screens. No data migration: only `order` numbers change, and the stored shape stays the same.

## What the draft got wrong, corrected here

A builder's draft (pasted by Joel, 2026-12-05) was the starting point. Checked against `main`:

- The draft had the routine comparison ignore order altogether. That would stop a deliberate Move up or Move down from ever offering to save to the routine. Joel chose instead to compare against the planned order before the rewrite (above).
- That comparison already runs before the finish (`LogScreen.tsx`, `finish`), so it needs no change. But **saving** to the routine runs later, after the finish, and copies the workout's order as stored then (`routineService.applyWorkoutToRoutine`). After this task that would be the actual order. So the planned order must be kept at Finish and handed to the save (step 3 below).
- The 12-hour path never asks about the routine today (`finishStale`), and still won't.

## Read first, and only these

- `docs/logging-screen.md`: section 10
- `docs/data-model.md`: section 4.2, `WorkoutExercise` and `WorkoutSet` only
- `src/core/services/workoutService.ts`: the `finishWorkout` declaration and implementation, `renumberExercises`, and `commit`
- `src/core/services/services.test.ts`: the finish tests, for the setup
- `src/integration/workoutServiceDexie.test.ts`
- `src/core/services/routineService.ts`: the `applyWorkoutToRoutine` declaration and implementation, and `workoutRows`
- `src/core/services/routineDiff.test.ts`
- `src/app/screens/LogScreen.tsx`: `finish`, `finishStale` and `routineDialog`
- `src/app/screens/LogScreenFinish.test.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. The order rule (`src/core/services/actualOrder.ts`, new, plain TypeScript)

```ts
/**
 * The workout's exercises in the order they were done: by the `createdAt` of each one's
 * earliest set, earliest first; ties keep planned order; exercises with no sets follow, in
 * planned order. `rows` must be in planned order (sorted by `order`).
 */
export function actualOrder(rows: readonly WorkoutExercise[], sets: readonly WorkoutSet[]): WorkoutExercise[];
```

Synchronous, no database access. Use a stable sort, and compare times as ISO strings or with `Date.parse` (they are all UTC ISO strings).

### 2. Finish rewrites the order (`workoutService.ts`)

Inside `finishWorkout`'s existing transaction, after the status checks and before `putWorkout`:

- read the workout's exercises (`repo.listWorkoutExercises`, already sorted by `order`) and its sets (`repo.listSets({ workoutId })`);
- pass them to `actualOrder`, then write the new positions with `renumberExercises`, which only writes rows whose `order` changes.

Keep every `await` in the transaction a database call (fix 13a: awaiting an async helper that does no database work loses Dexie's transaction). `actualOrder` is synchronous, so call it without `await`.

Update the `finishWorkout` doc comment to say it saves the exercises in the order done. No new event: `workout.finished` still goes out once, after the commit. The `finishedAt` option and its checks stay as they are.

### 3. Saving to the routine uses the planned order (`routineService.ts`, `LogScreen.tsx`)

- `applyWorkoutToRoutine(routineId, workoutId, opts?: { order?: Id[] })`: when `order` is given, it lists workout exercise ids in the order to save. Rows whose id is in the list come first, in that order; any others follow in their stored order; ids not in the workout are skipped. Without `order` it works as today. Update its doc comment.
- In `LogScreen.tsx` `finish`: when it builds `changes` (a routine workout whose diff isn't empty), also keep `plannedOrder`, the ids of the workout's exercises sorted by `order`, read through `core.repository.listWorkoutExercises` **before** `finishWorkout` runs. On Save, pass it: `applyWorkoutToRoutine(routineId, workoutId, { order: plannedOrder })`.
- Don't change `diffWithWorkout` or `isRoutineDiffEmpty`. A reorder still counts as a change; the comparison already runs before the finish.
- `finishStale` needs no change: it calls `finishWorkout`, which now reorders, and it doesn't ask about the routine.

## Files to touch

`src/core/services/actualOrder.ts` and `src/core/services/actualOrder.test.ts` (new), `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/integration/workoutServiceDexie.test.ts`, `src/core/services/routineService.ts`, `src/core/services/routineDiff.test.ts`, `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx`, your STATUS.md row. No new npm packages. No change to stored data shapes, `DATA_SCHEMA_VERSION`, backup or CSV code, `src/plugin-api` or `src/plugins`: History, the workout detail and the CSV already follow `order`.

## Done when

- `actualOrder.test.ts`, with exercises A, B, C planned in that order:
  - sets logged on C, then A, then B gives C, A, B;
  - a later set on A after B's first set doesn't move A (only the first set counts);
  - B with no sets: A and C by time, then B; two with no sets keep their planned order at the end;
  - two first sets with the same `createdAt` keep planned order;
  - an edited `completedAt` doesn't change the result (only `createdAt` counts);
  - no sets at all leaves planned order.
- `services.test.ts`:
  - finishing a workout whose sets were logged on C, A, B (fake clock steps between them) saves `order` C 0, A 1, B 2;
  - the same through `finishWorkout(id, { finishedAt })` (the 12-hour path);
  - before Finish, the order is still the planned one;
  - a finish that fails (already finished, a bad `finishedAt`) changes no `order`;
  - editing a finished workout afterwards (adding a set to the first exercise) doesn't reorder it.
- `workoutServiceDexie.test.ts`: the C, A, B finish on `createDexieRepository` with fake-indexeddb saves the actual order, with no `PrematureCommitError`.
- `routineDiff.test.ts`: `applyWorkoutToRoutine` with `order` saves that order; ids not in the workout are skipped; rows missing from the list follow in stored order; without `order` it behaves as before.
- `LogScreenFinish.test.tsx`, starting from a made-up routine with A, B, C:
  - **Order forced by equipment:** log sets on C, then A, then B and Finish: "Save changes to this routine?" does not appear, and the finished workout's exercises are in order C, A, B.
  - **Deliberate move:** Move up on C twice (planned C, A, B), log on A, B, C in that order, Finish: the question appears; answering Save gives the routine C, A, B (the planned order), and the workout is saved A, B, C (the order done).
  - **Added exercise:** add D and log sets on D, A, B, C: the question appears (D added); Save gives the routine A, B, C, D, not D first.
  - **No sets:** log on C, then B, leave A empty, Finish: the workout is saved C, B, A, and the question doesn't appear (A is still in the workout, just with no sets, and the planned order matches the routine).
  - **12-hour path:** a stale workout with sets on C, then A is finished from the dialog and saved C, A, B, with no routine question.
- Existing tests pass unchanged, including 37c's `LogScreenDone.test.tsx` (Done on A, a set on each, Finish: no routine question).
- `npm run check` and `npm run build` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a routine with three exercises. Log a set on the third exercise first, then the first, then the second, and Finish. The app doesn't ask "Save changes to this routine?".
2. Open that workout in History: the exercises show in the order you did them (third, first, second). Open the routine: its order hasn't changed.
3. Start the routine again, use Move down to put the first exercise last, log a set on each from the top, and Finish. The app asks "Save changes to this routine?". Tap Save, then open the routine: it has the new order.
4. Open a workout finished before this update: its order is what it was.

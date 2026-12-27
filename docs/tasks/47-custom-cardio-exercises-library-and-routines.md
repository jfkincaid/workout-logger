# Task 47: Custom cardio exercises, Cardio filter, and cardio in routines

Milestone 10, cardio. Design: `docs/data-model.md` section 4.6.
Depends on: 45.

Lets Joel make his own cardio exercises (boxing rounds, a jump rope, an arc trainer), find cardio quickly in the Library and the exercise picker, and put cardio in a routine. No new npm packages.

## Build

### 1. Exercise service (`src/core/services/exerciseService.ts`)

- `NewExercise` gains `type?: ExerciseType` and `cardioSettings?: CardioSetting[]`. `createCustom` stores `type` only when `'cardio'`, and `cardioSettings` only for cardio and only when not empty; no duplicates, in the order given. `cardioSettings` on a strength exercise throws `ValidationError`. For a cardio exercise, `weightMeans` and `sides` are left out (ignored if given).
- `editCustom` may change `cardioSettings` of a cardio exercise (an empty list removes the key) but never `type`: a different `type` throws `ValidationError` (`An exercise's type is set when it is made`). Logged numbers never change meaning this way, and old pieces keep any setting values they have (task 46 still shows them).

### 2. Exercise editor (`src/app/screens/ExerciseEditScreen.tsx`)

- New exercise: a first choice **Type**, `Strength` (default) or `Cardio`, built like the existing "Weight means" choice. Choosing Cardio hides "Weight means" and "One side at a time" and shows **Settings to log**, three checkboxes: `Speed (mph)`, `Incline (%)`, `Level`, all off by default, with the muted line `Pick the ones your machine shows. You can leave them all off.`
- Editing an existing exercise: Type shows as plain text (`Type: Cardio`), not a choice. A cardio exercise's Settings to log can be changed.
- The exercise's read-only page (where `Weight: each side` shows today) shows `Cardio` and, if any, `Logs speed and incline`.

### 3. Cardio filter (`LibraryScreen.tsx` and `ExercisePicker.tsx`)

Add one chip, **Cardio**, at the front of the existing muscle chips in both. Selected, it shows only `type: 'cardio'` exercises, and clears the muscle chip (and the muscle chip clears it). Nothing else about the filters changes.

### 4. Routines (`RoutineItemRow.tsx`)

For a cardio exercise, the Sets and Reps target boxes are hidden; a cardio routine item has no targets (anything already stored is left alone and still saved). Rest stays. Starting a workout from the routine and "Save changes to this routine?" need no change, since they count exercises, not sets.

### 5. Help and README

In the **Cardio** section from task 45, add one sentence: `To add your own, like boxing rounds, make a new exercise in the Library and pick Cardio.`

## Read first, and only these

- `docs/data-model.md`: section 4.6
- `src/core/services/exerciseService.ts`, `src/core/services/services.test.ts` (only its exercise service tests)
- `src/app/screens/ExerciseEditScreen.tsx`, `src/app/screens/LibraryScreen.tsx`, `src/app/screens/Library.test.tsx`
- `src/app/components/ExercisePicker.tsx`, `src/app/components/ExercisePicker.test.tsx`
- `src/app/components/RoutineItemRow.tsx`, `src/app/screens/Routines.test.tsx`
- `src/app/help/helpContent.ts`, and the Cardio section of `README.md`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

The files above (not the docs); your STATUS.md row. No new npm packages.

## Done when

- Service tests: a custom cardio exercise with `['level']` is stored with `type` and `cardioSettings` and without `weightMeans` or `sides`; `cardioSettings` on strength is refused; changing `type` is refused; clearing `cardioSettings` removes the key; duplicates are refused.
- `Library.test.tsx`: making a cardio exercise with Speed and Incline saves those fields; Type is plain text when editing; the Cardio chip shows only cardio and turns off the muscle chip.
- `ExercisePicker.test.tsx`: the Cardio chip filters to the eight built-ins plus customs.
- `Routines.test.tsx`: a cardio routine item shows no Sets or Reps boxes; a strength one still does.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Library, New exercise: pick Cardio, name it `Boxing (Bag)`, leave the settings off, Save. Its page says Cardio.
2. Start a workout, Add exercise, tap the Cardio chip: the eight built-ins and Boxing (Bag) show. Add Boxing (Bag) and log 3 min at effort 8, then Add interval for 1 min at effort 2, then Repeat last 2 twice: six intervals.
3. Add Walk (Treadmill) to a routine: no Sets or Reps boxes on its row.

# Task 43: Cardio built-in exercises

Milestone 10, cardio. Design: `docs/data-model.md` section 4.6.
Depends on: 42.

Adds eight cardio exercises to the built-in library and teaches seeding to keep their `type` and `cardioSettings` in line. No screen change: they show up in the exercise picker by themselves (under Full body until task 47 adds a Cardio filter). Logging them comes in task 45. No new npm packages.

## Build

### 1. The list (`src/core/data/exercises.json`)

Don't open the file (it's blocked in `.claude/settings.json`). Append these eight entries at the end with a short throwaway Node script that reads the JSON, pushes them and writes it back with the same 2-space indent and a final newline. Don't commit the script.

| key | name | equipment | cardioSettings |
|---|---|---|---|
| `walk-treadmill` | Walk (Treadmill) | machine | speed, incline |
| `run-treadmill` | Run (Treadmill) | machine | speed, incline |
| `walk-outdoor` | Walk (Outdoor) | bodyweight | none |
| `run-outdoor` | Run (Outdoor) | bodyweight | none |
| `elliptical-machine` | Elliptical (Machine) | machine | level, incline |
| `bike-stationary` | Bike (Stationary) | machine | level |
| `rower-machine` | Rower (Machine) | machine | level |
| `stair-climber-machine` | Stair Climber (Machine) | machine | level |

Every one has `"type": "cardio"`, `"primaryMuscle": "full_body"`, `"secondaryMuscles": []`, no `weightMeans` or `sides`. Leave `cardioSettings` out where the table says none. Keys never change once released.

The treadmills offer both speed and incline because, on a treadmill, incline changes how hard walking is as much as speed does (section 4.6). No boxing built-in: Joel asked about it out of curiosity, and a custom cardio exercise (task 47) covers it.

### 2. Seeding (`src/core/data/seed.ts`)

`BuiltinExercise` gains optional `type` and `cardioSettings`. New entries copy them. For a built-in that is already stored, bring `type` and `cardioSettings` in line with the list exactly as `weightMeans` and `sides` are today (set when the list has them, removed when it doesn't, written only when something changed). Update the doc comment.

## Read first, and only these

- `docs/data-model.md`: sections 4.4 and 4.6
- `src/core/data/seed.ts`, `src/core/data/seed.test.ts`, `src/core/data/exercises.test.ts`
- `src/core/model/types.ts` (the `Exercise` type only)

Open other files only if a check fails, and name them in the pull request.

## Files to touch

`src/core/data/exercises.json`, `seed.ts`, `seed.test.ts`, `exercises.test.ts`; your STATUS.md row. No new npm packages.

## Done when

- `exercises.test.ts` still passes its existing checks (unique keys, kebab-case, names, muscles) and adds: exactly these eight entries have `type: 'cardio'`; each has the `cardioSettings` in the table, in that order; no strength entry has `type` or `cardioSettings`; the list now has 109 entries.
- `seed.test.ts`: a fresh database gets the eight with their fields; a database seeded before this task (a stored built-in with no `type`) gains nothing it shouldn't, and a stored cardio built-in whose `cardioSettings` was changed by hand is put back in line; running seed twice writes nothing the second time.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout and tap Add exercise: Walk (Treadmill), Run (Treadmill), Walk (Outdoor), Run (Outdoor), Elliptical (Machine), Bike (Stationary), Rower (Machine) and Stair Climber (Machine) are in the list. Don't log one yet (task 45 adds that); remove it again or discard the workout.

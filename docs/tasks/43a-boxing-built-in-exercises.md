# Task 43a: Boxing built-in exercises

Milestone 10, cardio (Joel, 2026-12-27, "Write the plan", for his son, who lifts and boxes). Design and research: `docs/data-model.md` section 4.6, "Boxing".
Depends on: 43, 47.

Adds four boxing exercises to the built-in library, so nobody has to make them as custom exercises. They are ordinary cardio exercises with no machine settings: each round is one piece. No screen change beyond the Help and README text, no data shape change, no new npm packages.

## The design

Bag, pads and sparring are separate exercises, not one exercise with a choice, because they are different work: sparring has far fewer punches but higher heart rate in later rounds, and it is the only one with head contact (section 4.6). Separate exercises keep each "Last time" line about the same kind of session, and keep sparring rounds countable later without any new field.

## Build

### 1. The list (`src/core/data/exercises.json`)

Don't open the file (it's blocked in `.claude/settings.json`). Append these four entries at the end with a short throwaway Node script that reads the JSON, pushes them and writes it back with the same 2-space indent and a final newline, as task 43 did. Don't commit the script.

| key | name | equipment |
|---|---|---|
| `boxing-heavy-bag` | Boxing (Heavy Bag) | other |
| `boxing-pads` | Boxing (Pads) | other |
| `boxing-sparring` | Boxing (Sparring) | bodyweight |
| `shadowboxing` | Shadowboxing | bodyweight |

Every one has `"type": "cardio"`, `"primaryMuscle": "full_body"`, `"secondaryMuscles": []`, and no `cardioSettings`, `weightMeans` or `sides`. The list goes from 109 to 113 entries. Keys never change once released.

### 2. Same-named exercises (`src/core/data/seed.ts`, `src/core/model/validation.ts`, `src/core/services/exerciseService.ts`)

A user may already have a custom exercise with one of these names (task 47's iPhone check suggested `Boxing (Bag)`, a different name, but someone could have typed `Boxing (Pads)`). Duplicate names are blocked everywhere else (fix 37b), so seeding must not make one.

- Move the private `comparable` helper from `exerciseService.ts` into `validation.ts`, exported as `comparableName` (same body and doc comment), and use it in `exerciseService.ts` instead. No behaviour change there.
- In `seedExercises`, when a built-in is not stored yet (no stored exercise has its `builtinKey`) but a stored exercise of any source, archived too, has the same `comparableName`, skip it: don't add it and don't count it. It is checked again at the next boot, so it appears once the other exercise is renamed. Built-ins that are already stored are handled exactly as now. Update the doc comment.

### 3. Help and README

In the **Cardio** section, replace the last sentence (`To add your own, like boxing rounds, make a new exercise in the Library and pick Cardio.`) with these, word for word, in both `README.md` (`### Cardio`) and `src/app/help/helpContent.ts`:

`For boxing, log each round as one piece and leave out the rest between rounds, so the total is time worked. Boxing (Sparring) keeps sparring rounds apart from bag and pad work. To add your own, like a jump rope, make a new exercise in the Library and pick Cardio.`

If a test quotes the old sentence, update it and say so in the pull request.

## Read first, and only these

- `docs/data-model.md`: section 4.6
- `src/core/data/seed.ts`, `src/core/data/seed.test.ts`, `src/core/data/exercises.test.ts`
- `src/core/model/validation.ts` and the lines of `src/core/services/exerciseService.ts` that define and use `comparable`
- The Cardio section of `README.md` and of `src/app/help/helpContent.ts`

Open other files only if a check fails, and name them in the pull request.

## Files to touch

`src/core/data/exercises.json`, `seed.ts`, `seed.test.ts`, `exercises.test.ts`, `src/core/model/validation.ts` (and its test file if it has one), `src/core/services/exerciseService.ts`, `src/app/help/helpContent.ts`, `README.md`; your STATUS.md row. No new npm packages.

## Done when

- `exercises.test.ts`: the cardio table lists these four with no settings, so exactly twelve entries are cardio; the strength check still passes; the list has 113 entries; existing checks (unique keys and names, kebab-case, valid equipment and muscles) still pass.
- `seed.test.ts`: a fresh database gets the four with `type: 'cardio'` and no `cardioSettings`; a database seeded before this task gains exactly these four and changes nothing else; a stored custom exercise named `boxing (pads)` (any capitals, extra spaces) keeps Boxing (Pads) from being added while the other three are, and once that custom exercise is renamed, the next seed adds it; running seed twice writes nothing the second time.
- A test for `comparableName` (ignores case and extra spaces), and the existing duplicate-name tests for the exercise service still pass unchanged.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Start a workout, tap Add exercise, then the Cardio chip: Boxing (Heavy Bag), Boxing (Pads), Boxing (Sparring) and Shadowboxing are in the list with the other cardio exercises.
2. Add Boxing (Heavy Bag). Log 3 min at effort 7, tap Add interval and log 3 min at effort 8, then tap Repeat last 2: four intervals and a Total row of 12:00. No Speed, Incline or Level box shows.
3. Open Help, Cardio: the new boxing sentences show.
4. If you made Boxing (Bag) during task 47's check, it is still there and works; you can archive it in the Library if you no longer want it (its past rounds stay in History). Discard this test workout.

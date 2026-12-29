# Data model

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 4. Data model

### 4.1 Rules

- All ids are UUIDs from `crypto.randomUUID()`.
- Times are ISO 8601 UTC strings (`2026-11-30T14:05:00.000Z`).
- `localDate` is the calendar day (`YYYY-MM-DD`) in the phone's time zone when the workout started. Calendar and history group by it.
- Weight is stored as a number with its own unit. The UI enters and shows pounds. Never convert stored values; convert only for display or export when needed.
- Exercises are archived, never deleted, so history keeps names.
- At most one workout is `in_progress` at a time.
- Optional fields that are absent are `undefined` (not `null`) unless the type says `| null`. Indexed optional fields (like `builtinKey`) must be left out, not set to `null`, so the unique index ignores them.

### 4.2 Types (`src/core/model/types.ts`)

```ts
export type Id = string;          // UUID
export type IsoDateTime = string; // ISO 8601 UTC
export type LocalDate = string;   // YYYY-MM-DD in the device time zone

export type WeightUnit = 'lb' | 'kg';
export type SetKind = 'warmup' | 'working';
export type WeightMeans = 'total' | 'each';
export type Sides = 'bilateral' | 'unilateral';

export type Equipment =
  | 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'smith'
  | 'kettlebell' | 'bodyweight' | 'band' | 'other';

export type Muscle =
  | 'chest' | 'back' | 'lats' | 'traps' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'obliques' | 'lower_back' | 'glutes' | 'quads' | 'hamstrings' | 'adductors'
  | 'abductors' | 'calves' | 'full_body' | 'other';

export interface Exercise {
  id: Id;
  name: string;                 // e.g. "Bench Press (Barbell)"
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  weightMeans?: WeightMeans;    // absent = 'total'; 'each' = one dumbbell, cable stack or machine side (task 36a)
  sides?: Sides;                // absent = 'bilateral'; 'unilateral' = one side at a time, reps per side (task 36a)
  source: 'builtin' | 'custom';
  builtinKey?: string;          // stable key from exercises.json, e.g. "bench-press-barbell"; builtin only
  archived: boolean;
  notes?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export interface RoutineItem {
  id: Id;
  exerciseId: Id;
  order: number;                // 0-based position
  targetSets?: number;          // shown as a hint, e.g. "3 × 8"
  targetReps?: number;
  restSeconds?: number;         // overrides the default rest
  notes?: string;
}

export interface Routine {
  id: Id;
  name: string;                 // e.g. "Push Day"
  items: RoutineItem[];         // kept sorted by order
  archived: boolean;
  notes?: string;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
}

export type WorkoutStatus = 'in_progress' | 'finished';

export interface Workout {
  id: Id;
  status: WorkoutStatus;
  name?: string;                // routine name at start, or user-entered
  routineId: Id | null;         // routine it started from, if any
  startedAt: IsoDateTime;
  finishedAt: IsoDateTime | null;
  localDate: LocalDate;
  timeZone: string;             // IANA zone at start, e.g. "America/New_York"
  notes?: string;
  pauses: WorkoutPause[];       // oldest first; [] when never paused (schema version 3, fix 18b)
  notStarted?: true;            // the clock hasn't started; absent = started (schema version 7, fix 18h). Only while in progress, with no pauses, sets or pieces; startedAt, localDate and timeZone are set again when it starts
  sessionEffort?: number;       // 0 to 10 whole numbers, how hard the whole workout was; absent = not rated (schema version 4, fix 18e)
  sessionEffortAt?: IsoDateTime; // when sessionEffort was given; present exactly when it is
  updatedAt: IsoDateTime;
}

export interface WorkoutPause {
  startedAt: IsoDateTime;
  endedAt: IsoDateTime | null;  // null while paused; at most one open, only while in progress
  reason: 'paused' | 'reopened'; // 'reopened': the gap between Finish and Resume (fix 18d)
}

export interface WorkoutExercise {
  id: Id;
  workoutId: Id;
  exerciseId: Id;
  order: number;                // while in progress: the planned order; at finish, rewritten to the order done (task 37f)
  routineItemId: Id | null;     // set when it came from a routine item
  restSeconds?: number;         // overrides the default rest for this workout
  notes?: string;               // the exercise's note in this workout (fix 18f), trimmed; absent when none
}

export interface WorkoutSet {
  id: Id;
  workoutId: Id;
  workoutExerciseId: Id;
  exerciseId: Id;               // copy of the parent's exerciseId, for fast history queries
  order: number;                // 0-based within the workout exercise
  kind: SetKind;
  weight: number;               // >= 0; for bodyweight exercises this is added load
  weightUnit: WeightUnit;       // 'lb' for everything logged in version 1
  reps: number;                 // integer >= 0
  rir: number | null;           // integer 0-10; null = not recorded
  notes?: string;
  completedAt: IsoDateTime;     // when it was logged (editable for past workouts)
  createdAt: IsoDateTime;       // set once by logSet; edits never change it (CSV logged_at)
  updatedAt: IsoDateTime;
}

export interface SettingRecord { key: string; value: unknown; }      // keys "core.*" or "plugin.<id>.*"
export interface PluginDataRecord { pluginId: string; key: string; value: unknown; updatedAt: IsoDateTime; }
export interface PluginMetaRecord { pluginId: string; dataVersion: number; }
export interface MetaRecord { key: string; value: unknown; }         // e.g. "restoreUndo"
```

Each-side weights and one-side reps belong to the exercise, never to a set (task 36a). A set's `weight` and `reps` are stored exactly as typed. Records leave `weightMeans` and `sides` out when they are the defaults (`'total'`, `'bilateral'`), so data saved before task 36a already reads correctly. Built-ins take them from `exercises.json` (seeding keeps them in line; built-ins can't be edited); custom exercises set them in the library (task 37). Anything that needs totals (a later chart, volume) works them out: the load moved per rep is `weight × 2` when `weightMeans` is `'each'`, otherwise `weight`; total reps are `reps × 2` when `sides` is `'unilateral'`, otherwise `reps`; volume is the two multiplied.

Validation limits (enforced in services, not only the UI): weight 0 to 2000, reps 0 to 999, RIR integer 0 to 10 or null, names 1 to 80 characters after trimming. A custom exercise name can't match another exercise's name ignoring case and spacing (follow-up 37b), and each word's first letter, except small words like "and" and "of" that aren't first, is capitalized when it is created or renamed (follow-up 37h); names already stored, in the app or in a backup, are never rewritten.

### 4.3 Core settings (`core.*` keys, defaults)

| Key | Type | Default |
|---|---|---|
| `core.weightUnit` | `'lb' \| 'kg'` | `'lb'` (no UI to change it in version 1) |
| `core.weightStep` | number | `5` (stepper increment, pounds) |
| `core.defaultRestSeconds` | number | `120` |
| `core.disabledPlugins` | string[] | `[]` |
| `core.lastBackupAt` | IsoDateTime or null | `null` |
| `core.backupNudgeDays` | number | `7` |
| `core.weekStartsOn` | `0 \| 1` | `0` (Sunday) |
| `core.keepScreenOn` | boolean | `false` (written before fix 39a; now read only when `core.screenAwake` is unset: `true` means `'workout'`) |
| `core.screenAwake` | `'off' \| 'workout' \| '2min' \| '5min' \| '10min'` | `'off'` (how long the screen stays on during a workout; timed choices count from the last tap; fix 39a) |
| `core.doneExercises` | `{ workoutId: Id; workoutExerciseIds: Id[] }` or null | `null` (cards marked Done on the Log screen, in the order marked; ignored unless `workoutId` is the workout in progress; task 37c) |
| `core.askSessionEffort` | boolean | `true` (after Finish, ask how hard the whole workout was, 0 to 10; fix 18e) |

### 4.4 Built-in exercise library (`src/core/data/exercises.json`)

Our own list, written for this project, released under the repository's license. No outside list is copied, so there is no third-party license to track.

Each entry:

```json
{ "key": "bench-press-barbell", "name": "Bench Press (Barbell)", "equipment": "barbell",
  "primaryMuscle": "chest", "secondaryMuscles": ["triceps", "shoulders"] }
```

An entry may also carry `"weightMeans": "each"` and `"sides": "unilateral"`, only when they differ from the defaults. Task 36a sets them (its file lists every named choice and the rules for the rest).

Rules: `key` is lowercase kebab-case and never changes once released. Names use "Movement (Equipment)". About 100 entries. It must include at least these:

- Barbell: Back Squat, Front Squat, Deadlift, Romanian Deadlift, Bench Press, Incline Bench Press, Overhead Press, Bent-Over Row, Hip Thrust, Barbell Curl, Good Morning, Shrug.
- Dumbbell: Bench Press, Incline Bench Press, Shoulder Press, Lateral Raise, Rear Delt Fly, One-Arm Row, Curl, Hammer Curl, Overhead Triceps Extension, Goblet Squat, Bulgarian Split Squat, Lunge, Romanian Deadlift, Fly, Shrug.
- Machine: Leg Press, Hack Squat, Leg Extension, Seated Leg Curl, Lying Leg Curl, Chest Press, Pec Deck, Shoulder Press, Seated Row, Lat Pulldown (also cable), Hip Abduction, Hip Adduction, Standing Calf Raise, Seated Calf Raise, Assisted Pull-Up, Preacher Curl, Triceps Dip machine, Glute Kickback.
- Cable: Triceps Pushdown, Overhead Triceps Extension, Curl, Face Pull, Seated Row, Crossover/Fly, Lateral Raise, Woodchopper, Crunch, Pull-Through.
- Smith machine: Squat, Bench Press, Incline Press, Shoulder Press.
- Bodyweight: Pull-Up, Chin-Up, Push-Up, Dip, Inverted Row, Plank (reps = seconds is not supported; log as reps), Hanging Leg Raise, Back Extension, Crunch.
- Kettlebell: Swing, Goblet Squat.

### 4.5 Dexie schema (`src/storage/dexie/db.ts`)

Database name: `workout-logger`. All of the owner's GitHub Pages sites share one browser origin, so the name must be specific to this app. Do not use `localStorage` for app data; if anything ever needs it, prefix keys with `workout-logger:`.

```ts
db.version(1).stores({
  exercises:        'id, &builtinKey, name, archived',
  routines:         'id, name, archived',
  workouts:         'id, status, localDate, startedAt',
  workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
  sets:             'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
  settings:         'key',
  pluginData:       '[pluginId+key], pluginId',
  pluginMeta:       'pluginId',
  meta:             'key',
});
```

Version 2 (task 36a) repeats these stores unchanged; it marks the new optional exercise fields and needs no `.upgrade()`, since absent means the default.

`DATA_SCHEMA_VERSION` in `src/core/model/schema.ts` equals the highest Dexie version number. Changing either requires the migration rules in section 6.4.

### 4.6 Cardio (milestone 10, tasks 42 to 49)

Joel's design (2026-12-27): cardio is a second kind of exercise that logs time, not weight and reps. A steady block is one piece of time; intervals (and boxing-style rounds) are several pieces. Optional parts stay out of sight until used.

**Data shape (schema version 5, task 42).** `Exercise.type?: 'strength' | 'cardio'` (absent = strength, so every earlier exercise stays strength) and, for cardio, `cardioSettings?: ('speed' | 'incline' | 'level')[]`, the machine settings its entry row offers. A cardio workout exercise keeps its pieces on the row itself, `WorkoutExercise.pieces?: CardioPiece[]`, the way a workout keeps its `pauses`; it never has sets, and a strength one never has pieces. Each `CardioPiece` has `seconds` (required, whole, 1 to 86400), `distance` and `distanceUnit` (`'mi'` for now; `'km'` kept possible, like `WeightUnit`), `speed` (mph), `incline` (%), `level`, `effort` (0 to 10) and the usual times; every optional number is `null` when not given. No new table or index, no Dexie upgrade step, and the backup migration only raises the version.

**Why pieces live on the workout exercise, not in the sets table:** every strength calculation (volume, hard sets, last time's sets, the Data screen's cards, the rest timer's `set.logged`) reads sets, so cardio can't leak into them. Nothing in fixes 35a and 35b needs to change. The one place cardio shows there: a cardio-only workout counts in the Data screen's `3 workouts` header line, which is right.

**Totals** are sums over pieces: time always, distance over pieces that have one. A piece's `completedAt` is when it was logged; a piece logged live covers roughly the `seconds` before it, which is what a heart rate join needs. Pieces added with "Repeat last 2" or typed in afterward carry the time they were entered, not the time they were done.

**Timer (tasks 50 and 51, Joel 2026-12-27, "Write the plan").** A piece can also be timed: Start saves `WorkoutExercise.timerStartedAt`, and Stop (or Next, which starts the next piece at the same moment) logs a piece with `seconds` worked out from it and `CardioPiece.startedAt` set, so its start and end are exact for a heart rate join. Only the start moment is stored, so the clock is right after a lock or a reopen; like the rest timer, a home screen web app can't show it or alert on the lock screen (section 7). One timer per workout. Pausing the workout or an ordinary Finish stops it and logs the piece; the 12-hour "Finish" cancels it instead. Editing a timed piece's time removes `startedAt`. Schema version 6; both fields are optional, so no upgrade step. Typing minutes still works and is unchanged.

**Built-ins (task 43):** Walk and Run (Treadmill), with speed and incline; Walk and Run (Outdoor), no settings; Elliptical (Machine), level and incline; Bike (Stationary), Rower (Machine) and Stair Climber (Machine), level. Primary muscle `full_body`. Task 43a adds Boxing (Heavy Bag), Boxing (Pads), Boxing (Sparring) and Shadowboxing, with no settings; anything else is a custom cardio exercise (task 47). Seeding skips a built-in whose name an existing exercise already has, so it never makes a duplicate name (fix 37b).

**Boxing (task 43a, Joel 2026-12-27, for his son, who lifts and boxes).** Each round is one piece; the rest between rounds is not logged, so the total is time worked. Bag, pads and sparring are separate exercises, not one exercise with a choice:

- **The load differs by kind of session.** In professional boxers doing six 3-minute rounds each of bag, pads and sparring, sparring had far fewer punches but higher heart rate in later rounds and in recovery ([Usher and Babraj 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10858063)).
- **The 0 to 10 session rating works in combat sports.** It tracks heart-rate load moderately to strongly and tracks lactate in striking sports, less well in young athletes ([Slimani et al. 2017](https://www.pubmed.gov/28933715/); in boxers, [Uchida et al. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3918568)). So the rating at Finish stays the main number.
- **Sparring is the head-contact part.** More fights went with smaller brain volumes and slower processing speed in professional fighters ([Bernick et al. 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4518758)), and brain-injury markers rose after amateur bouts ([Neselius et al. 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3319096/)). No study sets a safe number of sparring rounds; the ringside physicians' consensus gives return-to-sparring rules after a knockout but no limit ([Neidecker et al. 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6579496)). A separate Boxing (Sparring) exercise lets a later Data card count sparring rounds per week, with no limit shown.
- **Left out:** punch counts (trackers were 3% to 13% off even in shadowboxing and missed many hooks and uppercuts, and speed or power scores are untested: [Omcirk et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8123076)), head-impact counts (they need instrumented mouthguards: [Jansen et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8664317)), and a bell timer with a rest countdown (section 7: a home screen web app can't alert reliably when locked). A tracker's count can go in the exercise note (fix 18f).

**Rounds card (fixes 43b and 43c, Joel 2026-12-29).** The boxing cards first reused the time-and-distance card, so they showed Miles. Every boxing study counts rounds × round length × rest, and none records distance: amateur bouts are 3 × 3 minutes with 1 minute of rest ([Martusciello et al. 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12197034)), lab simulations copy it on bag and pads ([Finlay et al. 2018](https://core.ac.uk/download/227102933.pdf); [Finlay et al. 2020](https://doi.org/10.1519/JSC.0000000000002928)), and one study of professional training used 6 × 3 minutes for bag, pads and sparring ([Usher and Babraj 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10858063)). So `Exercise.cardioStyle?: 'rounds'` (absent = time and distance) marks the four boxing built-ins, and their card logs rounds:

- **No Miles, and pieces read as rounds:** "Round 1", "Total 3 rounds · 9:00", "Last time (Dec 20): 6 rounds, 18:00". Stored pieces are unchanged.
- **A Rounds box** (1 to start, up to 30) logs that many rounds of the typed length at once, because with gloves on most rounds will be typed in afterward. Min and Sec stay as they are (Joel: "Keep the time logging as you had originally").
- **Round length starts at 3:00** (Joel: "do the standard 3 mins"), the adult open standard; novices, masters and juniors box 1 to 2 minutes ([Ontario amateur rules](https://www.ontario.ca/document/amateur-combative-sport-rules-boxing/part-iv-competition-requirements)). After the first time, it fills in from the last round or last time, as every cardio card does.
- **Effort per round is off until switched on** (Joel's pick, "Settings switch, off at first"): core setting `rateEachRound`, default `false`. Labs take an RPE after each round and it rises with fatigue ([Finlay et al. 2018](https://core.ac.uk/download/227102933.pdf)), but no study checks it as a load measure round by round, and remembered afterward it is weaker still. The whole-session rating after Finish is the supported one: in Olympic boxers it moved with heart-rate load, and a rating 10 or 30 minutes after came out the same ([Uchida et al. 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC3918568)); in female college boxers it correlated with heart-rate load, strongly in bouts and less in training ([Xu et al. 2025](https://www.frontiersin.org/articles/10.3389/fpsyg.2025.1517102/full)).
- **No rest box.** Rounds timed with Start carry `startedAt`, so rest before a round is its `piece_started_at` less the previous round's `completed_at` in the CSV; rounds typed afterward carry the time they were typed, so neither rest nor a per-round heart-rate join is possible for them, though the whole session still lines up.
- **Typing comes first; the timer is tucked away (fix 43d, Joel 2026-12-29, "Tuck the timer away").** Testing 43c, Joel tapped Start by mistake and got rounds of a few seconds, and Next counted the rest as round time. On a rounds card, Log stands alone with a small "Time a round" link under it, and the timer has Stop and Cancel but no Next.
- The CSV gains a last column, `cardio_style` (`rounds` or empty). Custom exercises can't be marked as rounds yet; a "Log as rounds" choice in the Library can come later.

**Research behind the choices:**

- **Effort 0 to 10 per piece, optional.** The same scale as the workout's session effort (fix 18e), Foster's session RPE. Session RPE tracks heart-rate training load in steady and interval cycling and in basketball practice ([Foster et al. 2001](https://pubmed.ncbi.nlm.nih.gov/11708692/); review: [Haddad et al. 2017](https://www.frontiersin.org/articles/10.3389/fnins.2017.00612/full)). That evidence is for rating a whole session. Rating each interval is common coaching practice but has much less study behind it, so it stays optional, and the whole-workout rating at Finish remains the main load number (load = effort × minutes).
- **Speed and incline on treadmills.** In the ACSM walking equation, oxygen cost = 0.1 × speed + 1.8 × speed × grade + 3.5 (mL/kg/min, speed in m/min, grade as a fraction), so at 3 mph a 10% incline more than doubles the cost of level walking ([equation table](https://pmc.ncbi.nlm.nih.gov/articles/PMC7356312/table/jcm-09-01889-t001)). Speed alone would miss most of what makes a treadmill walk hard.
- **No machine calories.** Studies of elliptical trainers found their calorie readouts off by anything from about 3% to about 25%, mostly too high ([Vallecillos et al. 2015](https://digitalcommons.wku.edu/ijesab/vol2/iss7/34); [McLaughlin et al. 2016](https://digitalcommons.wku.edu/ijesab/vol2/iss8/44)), with one study suggesting about 100 extra calories per 30 minutes ([Glave et al. 2018](https://doaj.org/article/37d08913b6004a4f901ea440279679ef)). The evidence is thin: small samples, mostly ellipticals, two of them conference abstracts. Leaving calories out also keeps the entry row short.
- **Weekly minutes, later.** The US Physical Activity Guidelines (2nd edition, 2018) ask adults for 150 to 300 minutes a week of moderate aerobic activity, or 75 to 150 vigorous, or an equivalent mix, and say bouts of any length count ([guidelines, pages 6, 8 and 23](https://odphp.health.gov/sites/default/files/2019-09/Physical_Activity_Guidelines_2nd_edition.pdf)). A later Data card can show weekly cardio minutes against 150. Counting vigorous minutes double needs a rule for which pieces are vigorous; mapping the 0 to 10 effort numbers onto the guidelines' moderate and vigorous bands is not well tested, so that card's spec should decide it with Joel and say so in the app. It is not part of milestone 10.

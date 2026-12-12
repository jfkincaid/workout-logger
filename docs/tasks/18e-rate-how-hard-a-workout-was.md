# Fix 18e: Rate how hard a workout was

Follow-up after version 0.9.0 (Joel, 2026-12-09; design agreed 2026-12-11).
Depends on: 3d, 18b, 18c, 18d, 34, 39a, 41a (each must show `done` in STATUS.md).

A planned addition, not a fix. It comes after the three workout screen changes (18b pause, 18c Finish at the bottom, 18d resume a finished workout) and builds on all three.

## The problem

Joel chose session load (how hard the whole workout was × its minutes) for a future calendar chart. Today the app can only guess the "how hard" part from the RIR of each set. The research method behind session load (Foster's session-RPE) asks the lifter for one number for the whole workout instead. This task asks for that number with one tap after Finish.

## Research behind it

- **The method:** Foster et al. 2001 (https://pubmed.ncbi.nlm.nih.gov/11708692/): after the session the athlete answers "How was your workout?" on a 0 to 10 scale; load is that number × the session's minutes. Review of its validity: Haddad et al. 2017 (https://pmc.ncbi.nlm.nih.gov/articles/PMC5673663/), whose Table 1 gives the scale words used below.
- **In lifting:** McGuigan, Egan and Foster 2004 (https://jssm.org/jssm-03-8.xml-Fulltext) found the session rating reliable across two lifting sessions at the same intensity (ICC 0.95, 17 people). Singh et al. 2007 (https://ro.ecu.edu.au/ecuworks/1686) found it works for strength, hypertrophy and power sessions (15 men).
- **When to ask:** the method asks about 30 minutes after the session. In cycling (Christen et al. 2016, https://read.qxmd.com/read/26999454/temporal-robustness-of-the-session-rating-of-perceived-exertion) and boxing (Uchida et al. 2014, https://pmc.ncbi.nlm.nih.gov/articles/PMC3918568/) ratings from 5 or 10 minutes to 24 hours after matched the 30-minute one. The one lifting study on timing (Singh 2007) found the 5 and 10 minute ratings differed from the 30-minute one. That evidence is thin, so the app asks at Finish (when Joel is still holding the phone), saves the time of each rating so the gap can be checked later in the CSV, and lets him change the number later.

## The design

- **When:** right after **Finish workout** (fix 18c), after "Save changes to this routine?" when that shows. Not after the 12-hour dialog's Finish, and not after Discard.
- **The list:** a sheet titled `How hard was this workout?` with one line under it, `Think of the whole workout.` Then 11 rows, 0 at the top, each a number and Foster's words (rows 6, 8 and 9 have none):

  | Number | Words |
  |---|---|
  | 0 | Rest |
  | 1 | Very, very easy |
  | 2 | Easy |
  | 3 | Moderate |
  | 4 | Somewhat hard |
  | 5 | Hard |
  | 6 | |
  | 7 | Very hard |
  | 8 | |
  | 9 | |
  | 10 | Maximal |

- **One tap** on a row saves that number and closes the sheet. No second confirm.
- **Not now** at the bottom closes it and saves nothing. The app doesn't ask again for that workout (it can still be rated from its page).
- **The finished message** ("Workout finished: …" with **Resume**, fix 18d) shows after the routine question and the effort list are both closed, so it never sits on top of a sheet.
- **After a resume (fix 18d):** the second Finish asks again, with the first answer marked (a check mark on its row). A tap saves the new number. The bottom button then reads `Keep 7` (the current number) instead of Not now, and keeps it.
- **Later:** the workout's page (History or Calendar) shows an **Effort** row under the time: `7 · Very hard`, `6` (a number with no words), or `Not rated`. Tapping it opens the same list, with the current number marked, `Cancel` at the bottom, and, when rated, `Clear rating`. It works without tapping Edit.
- **On or off:** Settings gets a checkbox `Ask how hard each workout was`, on by default, with the help text `After Finish, rate the whole workout from 0 to 10.` Turned off, Finish never shows the list; the Effort row on the workout's page stays.
- **Saved data:** each workout can carry the number and the moment it was given. Load itself is not worked out or shown in this task; the future chart plugin does that (number × workout minutes, which already leave out pauses, fix 18b).

## Read first, and only these

- `docs/data-model.md`: section 4.2 (`Workout`), 4.3, 4.5
- `docs/storage-and-backup.md`: sections 6.3, 6.4 and 6.5
- `docs/logging-screen.md`: section 10
- `docs/plugin-api.md`: section 5.4 (only the changelog rule)
- `src/core/model/types.ts`, `src/core/model/schema.ts`
- `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`
- `src/core/services/settingsService.ts`, `src/core/services/settingsService.test.ts`
- `src/storage/dexie/db.ts`, `src/integration/workoutServiceDexie.test.ts`
- `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/makeFixture.ts`
- `src/ui/Sheet.tsx`, `src/ui/index.ts`
- `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenFinish.test.tsx`, `src/app/screens/LogScreenResume.test.tsx`
- `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`
- `src/app/screens/SettingsScreen.tsx`
- `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`
- `src/app/help/helpContent.ts` and the "User guide" in `README.md`
- `e2e/workout.e2e.ts`

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Data shape (schema version 4)

In `types.ts`, `Workout` gains, after `pauses`:

```ts
  sessionEffort?: number;           // 0 to 10, whole numbers, how hard the whole workout was (fix 18e); absent = not rated
  sessionEffortAt?: IsoDateTime;    // when that number was given; present exactly when sessionEffort is
```

Leave both keys out when not rated (never `undefined` or `null`), so a round trip stays deep-equal.

Follow section 6.4 in full, as fix 18b did for version 3:

1. **Fixture first.** Before changing `types.ts`, write the current made-up fixture out as `src/core/backup/__fixtures__/backup-v3.json` (a full `BackupFile` at `schemaVersion: 3`, 2-space indent; a throwaway script using `makeFixture.ts` is fine, don't commit it). It is frozen from now on.
2. `DATA_SCHEMA_VERSION = 4`. In `db.ts`, `this.version(4).stores({...})` repeating version 3's stores exactly. No `.upgrade()`: absent fields already mean "not rated"; say so in a one-line comment.
3. `migrateBackup_v3_to_v4` in `migrate.ts`: returns the file with `schemaVersion: 4` and nothing else changed.
4. `format.ts`: `sessionEffort` an optional whole number from 0 to 10, `sessionEffortAt` an optional time checked like the other times; refuse a workout that has one without the other.
5. `backup-v1.json`, `backup-v2.json` and their tests keep passing. Say in the pull request that the schema changed.

### 2. Scale words (`src/ui/effort.ts`, new, exported from `src/ui/index.ts`)

`EFFORT_WORDS: readonly string[]` (11 entries, index = number, `''` for 6, 8 and 9) and `effortText(n: number): string`, giving `7 · Very hard` or `6`. In `src/ui` so a future chart plugin can use the same words; it imports nothing from `src/`.

### 3. Workout service

`editWorkout`'s `changes` gains `sessionEffort?: number | null`:

- a whole number from 0 to 10 sets `sessionEffort` and sets `sessionEffortAt` to now (the service's clock), even when the number is the same as before;
- `null` removes both keys;
- anything else throws `ValidationError`;
- the workout must be finished, as for the other changes; emits `workout.edited` as today.

Moving `startedAt` does not move `sessionEffortAt`: it is the real moment of rating. `reopenWorkout` (fix 18d) keeps both fields.

### 4. Setting

In `settingsService.ts`, a core setting `askSessionEffort` (key `core.askSessionEffort`), boolean, default `true`, with its validator. In `SettingsScreen.tsx`, a checkbox row `Ask how hard each workout was` with the help text above, placed after the "Keep screen on" row and styled like the other rows.

### 5. The effort list (`src/app/components/SessionEffortSheet.tsx`, new)

Props: `open`, `current: number | undefined`, `mode: 'finish' | 'edit'`, `onPick(n: number)`, `onClose()`, and in edit mode `onClear()`.

- Uses the shared `Sheet`. Title and line as in the design.
- 11 rows, each a full-width button at least 44 points tall, showing the number and its words; accessible name `7 Very hard` (just `6` for a row with no words). The row for `current` shows a check mark and has `aria-pressed="true"`.
- Bottom button: in `finish` mode, `Not now`, or `Keep 7` when `current` is set; in `edit` mode, `Cancel`, plus `Clear rating` when `current` is set. All call `onClose` (or `onClear`).
- The sheet scrolls if it doesn't fit (iPhone SE). Nothing else on it: no slider, no text field.

### 6. The Log screen (`LogScreen.tsx`)

- After Finish workout, when there are sets: finish as today, then the routine question if any (task 31, fix 18d), then, if `askSessionEffort` is on, the effort list in `finish` mode with `current` the workout's `sessionEffort` (set only after a resume). A pick calls `editWorkout(id, { sessionEffort: n })`.
- Then show the finished message with Resume (fix 18d), after both are closed. Before this task 18d showed it at once; update `LogScreenResume.test.tsx`'s "Dialog closed" case to check that the message, with Resume, shows after the routine question is answered.
- The 12-hour dialog's Finish and every Discard: no effort list.

### 7. The workout's page (`WorkoutDetailScreen.tsx`)

An **Effort** row under the workout time, a button showing `effortText(n)` or `Not rated` (accessible name `Effort, 7 Very hard` or `Effort, not rated`). It opens the list in `edit` mode; a pick or Clear rating calls `editWorkout`. Shown in view mode and in Edit mode alike, only for finished workouts.

### 8. CSV (section 6.5)

Two new columns after `workout_end` (added by fix 3d, which follows `workout_paused_seconds`), last, so earlier spreadsheets keep their columns: `session_effort` (the number, empty when not rated) and `session_effort_at` (ISO UTC, empty when not rated). The header in section 6.5 is already updated. Add both to the README's CSV column list too.

### 9. Plugin API, Help and tests that finish

- `src/plugin-api/CHANGELOG.md`: a dated line: `Workout` gains optional `sessionEffort` and `sessionEffortAt`; additive, `PLUGIN_API_VERSION` stays 1.
- Help: add `After Finish you can rate how hard the whole workout was, from 0 to 10. Tap Not now to skip, or rate it later on the workout's page in History. Settings can turn the question off.` to `helpContent.ts` and the README User guide.
- Any test that taps Finish workout and then checks the screen (the e2e test, `LogScreenFinish`, `LogScreenDone`, `StartFromRoutine`, `logScreenDexie` and any other that fails) taps `Not now` or a number where the list now appears. Keep what each test checks.

## Files to touch

`src/core/model/types.ts`, `src/core/model/schema.ts`, `src/storage/dexie/db.ts`, `src/integration/workoutServiceDexie.test.ts`, `src/core/backup/format.ts`, `src/core/backup/migrate.ts`, `src/core/backup/backup.test.ts`, `src/core/backup/__fixtures__/backup-v3.json` (new, frozen), `src/core/backup/__fixtures__/makeFixture.ts`, `src/core/services/workoutService.ts`, `src/core/services/services.test.ts`, `src/core/services/settingsService.ts`, `src/core/services/settingsService.test.ts`, `src/ui/effort.ts` and its test (new), `src/ui/index.ts`, `src/app/components/SessionEffortSheet.tsx` and `src/app/components/SessionEffortSheet.test.tsx` (new), `src/app/screens/LogScreen.tsx`, `src/app/screens/LogScreenEffort.test.tsx` (new), `src/app/screens/LogScreenResume.test.tsx`, `src/app/screens/WorkoutDetailScreen.tsx`, `src/app/screens/WorkoutDetail.test.tsx`, `src/app/screens/SettingsScreen.tsx`, `src/plugins/backup/csv.ts`, `src/plugins/backup/csv.test.ts`, `src/plugin-api/CHANGELOG.md`, `src/app/help/helpContent.ts`, `README.md`, the CSS file that styles sheets or the workout detail screen (only if needed), the tests that tap Finish workout (listed in step 9), `e2e/workout.e2e.ts`, your STATUS.md row. No new npm packages.

## Done when

- `effort.test.ts`: `effortText` for 0, 6, 7 and 10; 11 words with blanks at 6, 8 and 9.
- `services.test.ts`: rating a finished workout saves the number and the clock's time and emits `workout.edited`; rating again replaces both; `null` removes both keys; -1, 11, 7.5 and `NaN` throw `ValidationError`; rating an in-progress workout is refused; moving `startedAt` leaves `sessionEffortAt` alone; reopening (fix 18d) keeps the rating.
- `settingsService.test.ts`: the default is `true`; a non-boolean is refused.
- Backup: the frozen `backup-v3.json` restores into version 4 with every record unchanged except `schemaVersion`; `makeFixture.ts` gains one made-up rated workout and the round trip stays deep-equal; a workout with `sessionEffort: 11`, or with one field and not the other, is refused; older fixtures still restore.
- Dexie: an existing version 3 database opens as version 4 with its workouts unchanged.
- `SessionEffortSheet.test.tsx`: 11 rows with the right names; the current row is pressed; Not now, Keep 7, Cancel and Clear rating appear in the right cases.
- `LogScreenEffort.test.tsx`:
  - **Rate:** Finish workout, confirm, tap `7 Very hard`: the workout is saved with 7, the list closes, then the finished message shows.
  - **Not now:** Finish, Not now: nothing is saved and the list doesn't come back.
  - **After the routine question:** from a made-up routine with an added exercise, Finish: the routine question comes first, the list second.
  - **Setting off:** with `askSessionEffort` false, Finish shows no list.
  - **12-hour Finish:** no list.
  - **After a resume:** rate 7, Resume, Finish again: the list shows with 7 marked and `Keep 7`; Keep 7 leaves 7 and its time; tapping 8 saves 8 with a new time.
- `WorkoutDetail.test.tsx`: the Effort row reads `Not rated`, then `7 · Very hard` after a pick, and `Not rated` after Clear rating.
- `csv.test.ts`: the last three header columns are `workout_end,session_effort,session_effort_at` (`workout_end` from fix 3d); a rated workout's rows carry the number and time, an unrated one's are empty.
- `npm run check`, `npm run build` and `npm run e2e` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Log a set and tap **Finish workout**, then confirm. The list "How hard was this workout?" shows 0 to 10 with words. Tap **7**: it closes, then the finished message shows.
2. Open the workout in History: the Effort row reads `7 · Very hard`. Tap it, pick **6**: it reads `6`. Tap it again and tap **Clear rating**: it reads `Not rated`.
3. Start and finish another workout and tap **Not now**: no rating is saved.
4. Finish one more, rate it, tap **Resume** on the finished message, then finish again: the list shows your number with a check mark and a **Keep** button.
5. In Settings, untick **Ask how hard each workout was** and finish a workout: no list. Tick it again.
6. Export the sets CSV: its last columns are `workout_end`, `session_effort` and `session_effort_at`.

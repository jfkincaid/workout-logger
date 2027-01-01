# Workout Logger

An iPhone lifting logger built as an offline Progressive Web App (Preact, TypeScript, Vite). Data stays on the device. See [PLAN.md](PLAN.md) for the overview and a map of the docs.

Live app: https://jfkincaid.github.io/workout-logger/

Note: if a GitHub Pages user site is ever published at the root of the same domain, its service worker must not claim `/workout-logger/`.

## User guide

You can read this guide in the app too: More, then Help. Its text is in `src/app/help/helpContent.ts`; when you change one, change the other.

### Install

#### Put the app on your Home Screen

1. In **Safari**, open jfkincaid.github.io/workout-logger. It must be Safari.
2. Tap **⋯** at the right of the address bar, then **Share**. On older iPhones, tap **Share** at the bottom of the screen instead.
3. Scroll down the list and tap **Add to Home Screen**.
4. If you see **Open as Web App**, leave it on. Tap **Add**.
5. From now on, open the app from its Home Screen icon.

- A Safari tab and the Home Screen app keep separate data.
- After one visit the app works offline, even in airplane mode.
- Deleting the Home Screen icon deletes your data, and iOS can clear it when the phone is short on space. Back up often.

### Log a workout

#### Start a workout

1. On the **Log** tab, tap **New workout**. To start from a routine, tap **Use** beside it.
2. The top of the screen reads **Not started**, so you can add exercises before the clock runs.
3. When you begin, scroll to the bottom and tap **Start workout**. Logging your first set starts it too.

#### Add an exercise

1. Scroll to the bottom of the workout and tap **Add exercise**.
2. Type in **Search**, or narrow the list with **All**, **Strength** or **Cardio** and the **Equipment** and **Muscle** buttons.
3. Tap the exercise to add it.

#### Log a set

1. On the exercise's card, check **Weight** and **Reps**. They start with last time's numbers, warm-ups first.
2. Tap **Warm-up** if it's a warm-up. If you like, tap how many more reps you could have done (**RIR**, 0 to 5), or **–** for none.
3. Tap **Log set**. The set is saved at once and the rest timer starts.

#### Finish an exercise

1. Tap **Done** at the top right of the exercise's card. It shrinks to one line at the top of the workout.
2. To open it again, tap that line.

#### Finish the workout

1. Scroll to the bottom and tap **Finish workout**, then **Finish**.
2. If you changed a routine's exercises, tap **Save to routine** or **Keep routine as is**.
3. Tap a number from 0 to 10 for how hard the whole workout was, or **Not now**.
4. A **Workout finished** message shows for about 8 seconds. Finished too early? Tap **Resume** on it.

- To stop the 0 to 10 question, go to **More**, **Settings** and turn off **Ask how hard each workout was**.
- A workout left open for 12 hours asks whether to **Finish**, **Keep going** or **Discard**.

### Change a workout

#### Edit or delete a set

1. Tap the logged set on the exercise's card.
2. Change the numbers and tap **Save**. Or tap **Delete**, then **Delete** again.

#### Move, swap or remove an exercise

1. Tap **⋯** on the exercise's card, next to **Done**.
2. Tap **Move up**, **Move down**, **Swap exercise** or **Remove**.

- **Swap exercise** shows only until you log a set. After that the menu offers **Add another exercise after this one**.

#### Add a note to an exercise

1. Tap **⋯** on the exercise's card, then **Add note** (or **Edit note**).
2. Type the note and tap **Save**. It shows in grey under the exercise's name, and in the CSV.

#### Pause a workout

1. Tap **⋯** at the top right of the screen, next to the clock (not the ⋯ on an exercise card).
2. Tap **Pause workout**. The clock and rest timer stop, and the paused minutes don't count.
3. To go on, tap **Resume** in the yellow **Paused** bar, or just log your next set.

- **Pause workout** shows only once the workout has started.

#### Rename or discard a workout

- To rename it, tap its name at the top, type the new name and tap **Save**.
- To throw it away, tap **⋯** at the top right, then **Discard workout**, then **Discard**. Its sets are deleted too.

#### Resume a finished workout

1. On the **History** tab, tap the workout.
2. Tap **Resume workout**, next to **Edit** near the top.

- It shows for 12 hours after Finish, and only when no other workout is open.

#### Fix a past workout

1. On the **History** tab, tap the workout. Or on **Calendar**, tap the day, then the workout.
2. Tap **Edit** near the top.
3. Change the name, start time or notes and tap **Save details**. Tap a set to change it, or use an exercise's **⋯**.
4. Tap **Done** (where **Edit** was) when you've finished.

#### Rate a workout later

1. On the **History** tab, tap the workout.
2. Tap **Effort**, under the date, then a number from 0 to 10.

#### Delete a workout

- On the **History** tab, swipe the workout left, tap **Delete**, then **Delete workout**.
- Or open it, tap **Edit**, scroll to the bottom and tap **Delete workout**.

### Cardio

Cardio exercises, like Walk (Treadmill), log time instead of sets.

- The app doesn't show machine calories: studies of elliptical trainers found their readouts often run high.
- To add your own cardio, like a jump rope, see **Exercises**.

#### Log a piece by typing it

1. Add a cardio exercise with **Add exercise** (tap **Cardio** to see only cardio).
2. On its card, type **Min** and **Sec**. If you like, add **Miles**, the machine settings and **Effort (0–10)**.
3. Tap **Log**.

#### Let the app time it

1. On the cardio card, tap **Start** when you begin.
2. Tap **Stop** when you finish. For intervals, tap **Next** to end this piece and start the next at once.

- **Cancel** under the clock throws the timer away.
- The timer keeps the right time if the phone locks, but can't alert you on the lock screen.

#### Add intervals

- After the first piece, tap **Add interval** for the next one.
- Tap **Repeat last 2** to add your last two pieces again.

#### Log boxing rounds

1. **Log** tab: tap **Add exercise**, tap **Cardio**, then pick a boxing exercise, like **Boxing (Pads)**.
2. On its card, type **Rounds**, then each round's **Min** and **Sec**. The time starts at 3:00, then fills in from your last round.
3. Tap **Log**. The card lists Round 1, Round 2 and so on, with the total time worked.

- **Add round** opens the boxes for one more round. **Repeat last round** adds a copy of your last round.
- **Boxing (Sparring)** keeps sparring apart from bag and pad work.

#### Time a round

1. On the boxing card, tap **Time a round** under **Log** at the bell.
2. Tap **Stop** when the round ends. The rest between rounds stays out, so the total is time worked.
3. For the next round, tap **Add round**, then **Time a round** again.

- **Cancel** under the clock throws that round away.
- Forgot to tap **Stop**? Tap the round in the list to fix its time.

#### Choose how to log boxing

- **Type all rounds after the session:** quickest, with no phone in your gloves. Each round keeps the time you typed it, so it can't be lined up with heart rate from your watch.
- **Type each round during the rest:** keeps a running count, but a one-minute rest is short with gloves on.
- **Time each round:** saves when each round started and ended, so the CSV export can line rounds up with your watch's heart rate and show your rest. It means touching the phone at every bell.
- **Rate each round:** turn on **Rate each boxing round** in **More**, **Settings**. It shows how hard rounds got as you tired, but studies haven't tested it as a measure of training load, and ratings given later from memory are weaker.
- **Rate the whole session:** the 0 to 10 question after **Finish**. This is the measure research supports for boxing, so answer it even if you skip the rest.

### Routines

A routine is a saved list of exercises to start a workout from.

#### Make a routine

1. On the **Routines** tab, tap **New routine**.
2. Type a name and tap **Create**.
3. On the routine's screen, tap **Add exercise** for each exercise. Fill in **Sets**, **Reps** and **Rest** if you like.

#### Start a workout from a routine

- Tap **Use** beside the routine, on the **Routines** tab or the **Log** tab.
- If you change its exercises during the workout, Finish asks whether to save the changes to the routine.

#### Change a routine

1. On the **Routines** tab, tap the routine's name or **Edit**.
2. Change the name or targets, use the up and down arrows to reorder, tap **Remove**, or tap **Add exercise**. Changes save as you go.

#### Copy a routine

1. On the **Routines** tab, tap the routine's **Edit**.
2. Scroll to the bottom and tap **Duplicate routine**.

#### Archive a routine

1. On the **Routines** tab, tap the routine's **Edit**.
2. Scroll to the bottom and tap **Archive routine**.
3. Tap **Archive**. Your past workouts don't change.

#### Bring back an archived routine

1. On the **Routines** tab, tick **Show archived**, under **New routine**. It shows only when a routine is archived.
2. Tap the archived routine's **Edit**.
3. Scroll to the bottom and tap **Unarchive routine**.

### Exercises

#### Add your own exercise

1. Tap **More**, then **Library**.
2. Tap **Create custom exercise**, under the search and filters.
3. Choose **Strength** or **Cardio**, type the name and pick its details.
4. Scroll to the bottom and tap **Create exercise**.

#### See an exercise's history

- On the **History** tab, tap **Exercises** at the top, then the exercise.
- Or in **Library**, tap the exercise, then **History**.

#### Archive an exercise

1. Tap **More**, then **Library**, then the exercise.
2. Scroll to the bottom and tap **Archive**, then **Archive** again.

- Past workouts and routines keep it. It just leaves the list you pick from.

#### Bring back an archived exercise

1. Tap **More**, then **Library**, and tick **Archived**.
2. Tap the exercise, scroll to the bottom and tap **Unarchive**.

### Rest timer

The rest timer starts when you log a set and shows at the top of the workout.

- Tap **−15 s** or **+15 s** to change it, or **Skip** to end it.
- iPhone web apps can't alert you while the phone is locked or the app is in the background, so the timer chimes only while the app is on screen. When you come back, it shows how long ago rest ended.

#### Change the rest time

- For all exercises: tap **More**, **Settings**, then **Default rest**.
- For one exercise in this workout: tap **⋯** on its card and choose **Set rest time**.
- For an exercise in a routine: set its **Rest** on the routine's screen.
- **More**, **Settings** also has the rest timer's other choices, like **Rest after warm-up sets** and **Play a chime when rest ends**.

### Backup and restore

Your data lives only on this phone.

#### Back up

1. Tap **More**, then **Backup & export**.
2. Tap **Back up now (JSON)**.
3. Save the file to Files or iCloud Drive.

- The app reminds you after the days set in **More**, **Settings**, **Remind me to back up after**.

#### Restore a backup

1. Tap **More**, then **Backup & export**.
2. Under **Restore from backup**, tap **Choose a backup file** and pick it.
3. Check the preview. To keep a copy of what's on the phone now, tap **Back up this phone first**. Then tap **Replace all my data**, or **Cancel**.
4. Changed your mind? Tap **Undo last restore**.

- A backup from a newer version is refused: update the app first.
- New phone: back up on the old one, restore on the new one.
- Restore only backups you made yourself or got from someone you trust. Restoring replaces everything on this phone.

### CSV export

#### Export a spreadsheet file

1. Tap **More**, then **Backup & export**.
2. Tap **Export sets (CSV)**.

- One row per set or cardio piece, finished workouts only. It's for spreadsheets, R or Python, and can't be restored.
- rir is empty when you didn't enter it.
- When weight_means is each, the total is weight × 2. When sides is unilateral, reps are per side.
- logged_at is when the set was first logged and never changes.
- A name or note that starts with =, +, - or @ gets a ' in front, so spreadsheets show it as text.
- The full column list is in the user guide in the project's README on GitHub.

The file is named `workout-logger-sets-YYYY-MM-DD.csv`, with the oldest workouts first. Columns:

`date, workout_start, time_zone, workout_name, exercise, equipment, primary_muscle, exercise_order, set_order, set_kind, weight, weight_unit, weight_means, sides, reps, rir, completed_at, logged_at, workout_id, exercise_id, set_id, workout_paused_seconds, workout_end, session_effort, session_effort_at, exercise_note, exercise_type, piece_seconds, distance, distance_unit, speed, incline, level, piece_effort, piece_started_at, cardio_style`

- `date` is the local date. Times are ISO UTC. `time_zone` is the workout's own time zone.
- `completed_at` can be edited later; `logged_at` is when the set was first logged and never changes.
- `rir` is empty when you didn't enter it.
- `workout_end` is when the workout was finished; `workout_paused_seconds` is the time it was paused, in whole seconds.
- `session_effort` is how hard the whole workout was, 0 to 10, and `session_effort_at` is when you gave that number; both are empty when the workout wasn't rated.
- A name or note that starts with =, +, - or @ gets a ' in front, so spreadsheets show it as text. Numbers are unchanged.
- `exercise_note` is the note you added to that exercise in the workout, repeated on each of its sets; empty when there is none.
- `weight_means` is `total` or `each`, and `sides` is `bilateral` or `unilateral`. `weight` and `reps` are as you typed them: when `weight_means` is `each`, the total is `weight` times 2, and when `sides` is `unilateral`, reps are per side.
- Cardio rows have `exercise_type` `cardio`, one row per piece (a steady block is one piece), with the weight, reps and RIR columns empty. `piece_seconds` is its time, `speed` is mph and `incline` is percent. A piece covers about the `piece_seconds` before its `completed_at` when it was logged live.
- `piece_started_at` is filled only when the app timed the piece with Start; then the piece ran from `piece_started_at` to `completed_at`.
- `cardio_style` is `rounds` on boxing rows: each row is one round, and the round number is `set_order` + 1.

### Data

#### See your training data

1. Tap **More**, then **Data**.

- It shows your hard sets per muscle for this week and the three before, and each lift you've done at least twice with its best set from the last few sessions. It's worked out on this phone.

### Update the app

#### Get a new version

1. When **Update ready: Reload** appears at the top, tap **Reload**.

- The app never reloads by itself. While a workout is open, the message waits until you finish or discard it.
- The version number is at the bottom of Help and of **More**, **Settings**.

### Security and privacy

See [Security and privacy](#security-and-privacy-1) below.

## Security and privacy

- Your workouts stay on your phone. They are stored in the browser's own database on the device, and the app never sends them anywhere.
- There is no tracking, no analytics, no accounts and no third-party services or scripts. The app makes no network requests of its own, and a Content Security Policy in `index.html` makes the browser enforce this.
- Backups are files you create and keep yourself (**More**, then **Backup & export**). Nothing is uploaded; where the file goes is up to you.

Your workouts are stored only on this phone, inside the app. Nothing is sent anywhere, and there is no account and no tracking.

The app has no lock of its own, so anyone who can unlock your phone can see your history. Backup and CSV files are plain files that anyone can read, so share them only with people you trust.

Restore only backups you made yourself or got from someone you trust. Restoring replaces everything on this phone. **Undo last restore** on the Backup & export screen brings back what you had.

The official app is only at [jfkincaid.github.io/workout-logger](https://jfkincaid.github.io/workout-logger/). Copies at other addresses are not this app and may not be safe.

The app never asks for payment details.

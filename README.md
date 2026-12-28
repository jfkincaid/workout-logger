# Workout Logger

An iPhone lifting logger built as an offline Progressive Web App (Preact, TypeScript, Vite). Data stays on the device. See [PLAN.md](PLAN.md) for the overview and a map of the docs.

Live app: https://jfkincaid.github.io/workout-logger/

Note: if a GitHub Pages user site is ever published at the root of the same domain, its service worker must not claim `/workout-logger/`.

## User guide

You can read this guide in the app too: More, then Help. Its text is in `src/app/help/helpContent.ts`; when you change one, change the other.

### Install on iPhone

1. Open https://jfkincaid.github.io/workout-logger/ in **Safari** (it must be Safari, not another browser).
2. Tap the Share button, then **Add to Home Screen**, then **Add**.
3. Open the app from the new home screen icon, and always use it from there.

The copy in a Safari tab and the copy on the home screen are separate, and each keeps its own data. If you open the app in a Safari tab, a banner reminds you to use the home screen icon. After one visit the app works offline, including in airplane mode.

**Deleting the home screen icon deletes the app's data.** iOS can also clear a web app's storage when the phone is short on space. Make backups (below).

### Log a workout

1. On the Log tab, tap **New workout** (or **Use** beside a routine). Add exercises at your own pace: the clock starts when you tap Start workout, or when you log your first set.
2. Tap **Add exercise** and pick from the library. Search by name, or add your own in the Library tab. Narrow the list with All, Strength or Cardio, and the Equipment and Muscle menus.
3. Enter weight and reps (RIR, reps in reserve, is optional) and tap **Log set**. Each set is saved the moment you tap. The "Last time" line shows your previous numbers, and each new set starts with last time's numbers in order, warm-ups first with Warm-up already on. After last time's sets, it copies your previous set.
4. Tap the `⋯` menu on an exercise to move, swap or remove it, or set its rest time. Tap a logged set to edit or delete it. Tap **Done** on an exercise when you finish it.
5. Tap **Finish workout** at the bottom to save the workout. If you leave a workout open for more than 12 hours, the app asks whether to finish it or keep going.

Need a break? Open the `⋯` menu and tap **Pause workout**: the clock and rest timer stop and the minutes don't count. Tap **Resume**, or just log your next set. Finished too early? Tap **Resume** on the finished message, or **Resume workout** on the workout in History, within 12 hours.

After Finish you can rate how hard the whole workout was, from 0 to 10. Tap Not now to skip, or rate it later on the workout's page in History. Settings can turn the question off.

To jot something down, like a seat setting, tap ⋯ on an exercise and choose Add note. The note shows under the exercise's name and in the CSV.

History and Calendar show finished workouts. Tap one to see it or fix a number. In History, swipe a workout left to delete it.

### Cardio

Cardio exercises, like Walk (Treadmill), log time instead of sets. Type the minutes, and if you like the miles, a machine setting and how hard it felt from 0 to 10, then tap Log. Or tap Start when you begin and Stop when you finish, and the app times it. For intervals, tap Next to start the next one straight away. The timer keeps the right time if the phone locks, but can't alert you on the lock screen. For intervals, tap Add interval after the first piece, or Repeat last 2 to add another round. The app doesn't show machine calories: studies of elliptical trainers found their readouts often run high. For boxing, log each round as one piece and leave out the rest between rounds, so the total is time worked. Boxing (Sparring) keeps sparring rounds apart from bag and pad work. To add your own, like a jump rope, make a new exercise in the Library and pick Cardio.

### Routines

A routine is a saved list of exercises. Make one in the Routines tab, then tap **Use** to start a workout from it. To change or archive a routine, tap its name or **Edit**. When you change the exercises during a workout, the app asks whether to save the changes to the routine.

To put away a routine you don't use, tap Edit, then Archive routine. To bring it back, turn on Show archived on the Routines tab, tap the routine's Edit, then Unarchive routine.

### Rest timer

The rest timer starts when you log a set. Set the default in Settings and a different time for any exercise from its `⋯` menu. The timer is based on the clock, so the time is right when you come back to the app.

Limits on iPhone: web apps cannot send an alert while the phone is locked or the app is in the background, and `navigator.vibrate` does nothing on iOS. The timer chimes only while the app is on screen. If the rest ended while you were away, it shows "Rest ended … ago".

### Back up and restore

Go to More, then **Backup & export**.

- **Back up now (JSON)** makes one file, `workout-logger-backup-YYYY-MM-DD.json`, with all of your data. Save it to Files or iCloud Drive, or send it to yourself. The app cannot upload it for you.
- Back up regularly: your data lives only on this phone. The app reminds you after the number of days set in Settings, and asks iOS to keep its storage, but neither is a guarantee.
- **Restore** reads a backup file and shows a preview (what is in the file against what is on the phone). Only **Replace all my data** changes anything. The previous data is kept so you can use **Undo last restore**.
- A backup from a newer version of the app is refused: update the app first. Older backups are upgraded automatically.
- To move to a new phone, export on the old one and restore on the new one.

### Export to a spreadsheet (CSV)

**Export sets (CSV)**, also on Backup & export, makes `workout-logger-sets-YYYY-MM-DD.csv`: one row per set, finished workouts only, oldest first. It is for spreadsheets, R or Python, and cannot be restored. Columns:

`date, workout_start, time_zone, workout_name, exercise, equipment, primary_muscle, exercise_order, set_order, set_kind, weight, weight_unit, weight_means, sides, reps, rir, completed_at, logged_at, workout_id, exercise_id, set_id, workout_paused_seconds, workout_end, session_effort, session_effort_at, exercise_note, exercise_type, piece_seconds, distance, distance_unit, speed, incline, level, piece_effort, piece_started_at`

- `date` is the local date. Times are ISO UTC. `time_zone` is the workout's own time zone.
- `completed_at` can be edited later; `logged_at` is when the set was first logged and never changes.
- `rir` is empty when you didn't enter it.
- `workout_end` is when the workout was finished; `workout_paused_seconds` is the time it was paused, in whole seconds.
- `session_effort` is how hard the whole workout was, 0 to 10, and `session_effort_at` is when you gave that number; both are empty when the workout wasn't rated.
- `exercise_note` is the note you added to that exercise in the workout, repeated on each of its sets; empty when there is none.
- `weight_means` is `total` or `each`, and `sides` is `bilateral` or `unilateral`. `weight` and `reps` are as you typed them: when `weight_means` is `each`, the total is `weight` times 2, and when `sides` is `unilateral`, reps are per side.
- Cardio rows have `exercise_type` `cardio`, one row per piece (a steady block is one piece), with the weight, reps and RIR columns empty. `piece_seconds` is its time, `speed` is mph and `incline` is percent. A piece covers about the `piece_seconds` before its `completed_at` when it was logged live.
- `piece_started_at` is filled only when the app timed the piece with Start; then the piece ran from `piece_started_at` to `completed_at`.

### Data

More, then Data, shows your hard sets per muscle for this week and the three weeks before, worked out on this phone. It also lists each lift you've done at least twice, with its best set from each of the last few sessions.

### Update the app

When a new version is ready, a small **Update ready: Reload** toast appears. Tap **Reload**. The app never reloads by itself, and during a workout the toast waits until you are on the start screen. The version number is at the bottom of Settings and Help.

## Privacy

- Your workouts stay on your phone. They are stored in the browser's own database on the device, and the app never sends them anywhere.
- There is no tracking, no analytics, no accounts and no third-party code. The app makes no network requests of its own, and a Content Security Policy in `index.html` makes the browser enforce this.
- Backups are files you create and keep yourself (Settings, Backup & export). Nothing is uploaded; where the file goes is up to you.

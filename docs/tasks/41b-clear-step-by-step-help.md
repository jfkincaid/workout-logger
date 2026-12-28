# Fix 41b: Clear, step-by-step Help

Joel's request (2026-12-28): "I want all instructions to be clear and concise and to not leave the user hunting for what to do." He found that Help says to archive a routine with "tap Edit, then Archive routine", but **Archive routine** is at the bottom of the routine's screen, below **Add exercise** and **Duplicate routine**, so you have to scroll to find it.

The planner checked every Help line against the screens on `main` at 4e38134 (all fixes through 29d built). Lines that leave you hunting today:

- Routines: Archive routine and Unarchive routine are at the bottom of the routine screen; Help doesn't say to scroll.
- Pause: "Open the ⋯ menu" when the screen has two kinds of ⋯ (the workout's, top right, and each exercise card's). Pause is in the workout's, and only after the workout starts.
- "Add your own in Library" (README: "the Library tab"): there is no Library tab. It's **More**, **Library**, **Create custom exercise**.
- Install: "Tap Share" no longer matches Safari on iOS 26, where Share sits inside **⋯** beside the address bar and **Add to Home Screen** is further down the list.
- "Tap Resume on the finished message": the message is gone after about 8 seconds. "Resume workout on the workout in History" doesn't say to open the workout first.
- "Make one on the Routines tab": no steps (New routine, name, Create, Add exercise).
- Cardio is one nine-sentence paragraph mixing steps and facts.
- "Settings can turn the question off": doesn't say where, or the setting's name.
- Update: says the message waits for "the start screen"; it actually waits until no workout is open.
- Missing tasks people look for: rename or discard a workout, fix or delete a past workout, archive an exercise, the rest bar's −15 s, +15 s and Skip, an exercise's history.

Depends on: 29d (must show `done` in STATUS.md).

Help text, the Help screen's markup and its tests, the README user guide and the install banner's one line. No data change, no service change, no new npm packages.

## How Help is written (also the rule in CLAUDE.md "Help text")

- One heading per thing someone wants to do, worded as that thing ("Archive a routine").
- Short numbered steps. Each starts with where you are: the tab or screen (**Routines** tab, **More**, then **Library**).
- Each button, box or menu item in **bold**, spelled exactly as on screen.
- Say where a control is when it isn't obvious: "at the bottom", "top right, next to the clock". Say "scroll to the bottom" when you have to scroll.
- Facts that aren't steps go in a short list after the steps. No filler, no repeats.

## Read first, and only these

- `src/app/help/helpContent.ts`, `src/app/help/HelpScreen.tsx`, `src/app/help/Help.test.tsx`
- `src/ui/styles/components.css`: the `.help-section` rules only (search for them)
- `README.md`: the "User guide" section only
- `src/app/components/InstallHint.tsx`, `src/app/components/InstallHint.test.tsx`

Open other files only if a check fails, and name them in the pull request.

## Build

1. **Bold in Help.** In `HelpScreen.tsx`, render `**word**` inside any Help string as `<strong>word</strong>` (a small function that splits on `**`; no HTML strings, no `dangerouslySetInnerHTML`, no new package). Add a test: a string with `**Use**` shows a `strong` element reading Use, and no Help section shows a literal `**`.
2. **Headings inside a section.** Add `{ kind: 'heading'; text: string }` to `HelpBlock`; it renders as an `h3` inside the section. In `components.css` (tokens only) give `.help-section h3` a small top margin and the body font size, so a section reads as a list of short how-tos.
3. **New text.** Replace `HELP_SECTIONS` with the text in "The Help text" below, word for word. Map it like this: `##` is a section (title, and the id in brackets), `###` is a `heading` block, a numbered list is a `steps` block, a `-` list is a `list` block, any other paragraph is a `text` block. Keep the `**` marks in the strings. Update the file's top comment to point to the "Help text" rule in CLAUDE.md.
4. **Tests.** In `Help.test.tsx`, `TITLES` becomes the eleven section titles below, and "nine sections" becomes eleven. Don't weaken any other check.
5. **README.** Replace everything in the "User guide" from "### Install on iPhone" to just before "## Privacy" with the same text, as Markdown: each Help section a `###` heading, each Help heading a `####` heading, the same steps, lists and bold. Keep README's longer CSV part (the file name, the full column list and its bullet notes) inside its CSV section, after the Help text's steps. Keep the line at the top saying Help and README must match.
6. **Install banner.** In `InstallHint.tsx`, "Tap the Share button in Safari, then "Add to Home Screen", then "Add"." becomes "In Safari, tap ⋯ beside the address bar (or Share at the bottom on older iPhones), then Share, then Add to Home Screen, then Add." Update its test if it checks that line.

## The Help text

## Install (install)

### Put the app on your Home Screen

1. In **Safari**, open jfkincaid.github.io/workout-logger. It must be Safari.
2. Tap **⋯** at the right of the address bar, then **Share**. On older iPhones, tap **Share** at the bottom of the screen instead.
3. Scroll down the list and tap **Add to Home Screen**.
4. If you see **Open as Web App**, leave it on. Tap **Add**.
5. From now on, open the app from its Home Screen icon.

- A Safari tab and the Home Screen app keep separate data.
- After one visit the app works offline, even in airplane mode.
- Deleting the Home Screen icon deletes your data, and iOS can clear it when the phone is short on space. Back up often.

## Log a workout (log)

### Start a workout

1. On the **Log** tab, tap **New workout**. To start from a routine, tap **Use** beside it.
2. The top of the screen reads **Not started**, so you can add exercises before the clock runs.
3. When you begin, scroll to the bottom and tap **Start workout**. Logging your first set starts it too.

### Add an exercise

1. Scroll to the bottom of the workout and tap **Add exercise**.
2. Type in **Search**, or narrow the list with **All**, **Strength** or **Cardio** and the **Equipment** and **Muscle** buttons.
3. Tap the exercise to add it.

### Log a set

1. On the exercise's card, check **Weight** and **Reps**. They start with last time's numbers, warm-ups first.
2. Tap **Warm-up** if it's a warm-up. If you like, tap how many more reps you could have done (**RIR**, 0 to 5), or **–** for none.
3. Tap **Log set**. The set is saved at once and the rest timer starts.

### Finish an exercise

1. Tap **Done** at the top right of the exercise's card. It shrinks to one line at the top of the workout.
2. To open it again, tap that line.

### Finish the workout

1. Scroll to the bottom and tap **Finish workout**, then **Finish**.
2. If you changed a routine's exercises, tap **Save to routine** or **Keep routine as is**.
3. Tap a number from 0 to 10 for how hard the whole workout was, or **Not now**.
4. A **Workout finished** message shows for about 8 seconds. Finished too early? Tap **Resume** on it.

- To stop the 0 to 10 question, go to **More**, **Settings** and turn off **Ask how hard each workout was**.
- A workout left open for 12 hours asks whether to **Finish**, **Keep going** or **Discard**.

## Change a workout (change)

### Edit or delete a set

1. Tap the logged set on the exercise's card.
2. Change the numbers and tap **Save**. Or tap **Delete**, then **Delete** again.

### Move, swap or remove an exercise

1. Tap **⋯** on the exercise's card, next to **Done**.
2. Tap **Move up**, **Move down**, **Swap exercise** or **Remove**.

- **Swap exercise** shows only until you log a set. After that the menu offers **Add another exercise after this one**.

### Add a note to an exercise

1. Tap **⋯** on the exercise's card, then **Add note** (or **Edit note**).
2. Type the note and tap **Save**. It shows in grey under the exercise's name, and in the CSV.

### Pause a workout

1. Tap **⋯** at the top right of the screen, next to the clock (not the ⋯ on an exercise card).
2. Tap **Pause workout**. The clock and rest timer stop, and the paused minutes don't count.
3. To go on, tap **Resume** in the yellow **Paused** bar, or just log your next set.

- **Pause workout** shows only once the workout has started.

### Rename or discard a workout

- To rename it, tap its name at the top, type the new name and tap **Save**.
- To throw it away, tap **⋯** at the top right, then **Discard workout**, then **Discard**. Its sets are deleted too.

### Resume a finished workout

1. On the **History** tab, tap the workout.
2. Tap **Resume workout**, next to **Edit** near the top.

- It shows for 12 hours after Finish, and only when no other workout is open.

### Fix a past workout

1. On the **History** tab, tap the workout. Or on **Calendar**, tap the day, then the workout.
2. Tap **Edit** near the top.
3. Change the name, start time or notes and tap **Save details**. Tap a set to change it, or use an exercise's **⋯**.
4. Tap **Done** (where **Edit** was) when you've finished.

### Rate a workout later

1. On the **History** tab, tap the workout.
2. Tap **Effort**, under the date, then a number from 0 to 10.

### Delete a workout

- On the **History** tab, swipe the workout left, tap **Delete**, then **Delete workout**.
- Or open it, tap **Edit**, scroll to the bottom and tap **Delete workout**.

## Cardio (cardio)

Cardio exercises, like Walk (Treadmill), log time instead of sets.

- The app doesn't show machine calories: studies of elliptical trainers found their readouts often run high.
- To add your own cardio, like a jump rope, see **Exercises**.

### Log a piece by typing it

1. Add a cardio exercise with **Add exercise** (tap **Cardio** to see only cardio).
2. On its card, type **Min** and **Sec**. If you like, add **Miles**, the machine settings and **Effort (0–10)**.
3. Tap **Log**.

### Let the app time it

1. On the cardio card, tap **Start** when you begin.
2. Tap **Stop** when you finish. For intervals, tap **Next** to end this piece and start the next at once.

- **Cancel** under the clock throws the timer away.
- The timer keeps the right time if the phone locks, but can't alert you on the lock screen.

### Add intervals or rounds

- After the first piece, tap **Add interval** for the next one.
- Tap **Repeat last 2** to add your last two pieces again as another round.

### Boxing

- Log each round as one piece and leave out the rest between rounds, so the total is time worked.
- **Boxing (Sparring)** keeps sparring apart from bag and pad work.

## Routines (routines)

A routine is a saved list of exercises to start a workout from.

### Make a routine

1. On the **Routines** tab, tap **New routine**.
2. Type a name and tap **Create**.
3. On the routine's screen, tap **Add exercise** for each exercise. Fill in **Sets**, **Reps** and **Rest** if you like.

### Start a workout from a routine

- Tap **Use** beside the routine, on the **Routines** tab or the **Log** tab.
- If you change its exercises during the workout, Finish asks whether to save the changes to the routine.

### Change a routine

1. On the **Routines** tab, tap the routine's name or **Edit**.
2. Change the name or targets, use the up and down arrows to reorder, tap **Remove**, or tap **Add exercise**. Changes save as you go.

### Copy a routine

1. On the **Routines** tab, tap the routine's **Edit**.
2. Scroll to the bottom and tap **Duplicate routine**.

### Archive a routine

1. On the **Routines** tab, tap the routine's **Edit**.
2. Scroll to the bottom and tap **Archive routine**.
3. Tap **Archive**. Your past workouts don't change.

### Bring back an archived routine

1. On the **Routines** tab, tick **Show archived**, under **New routine**. It shows only when a routine is archived.
2. Tap the archived routine's **Edit**.
3. Scroll to the bottom and tap **Unarchive routine**.

## Exercises (exercises)

### Add your own exercise

1. Tap **More**, then **Library**.
2. Tap **Create custom exercise**, under the search and filters.
3. Choose **Strength** or **Cardio**, type the name and pick its details.
4. Scroll to the bottom and tap **Create exercise**.

### See an exercise's history

- On the **History** tab, tap **Exercises** at the top, then the exercise.
- Or in **Library**, tap the exercise, then **History**.

### Archive an exercise

1. Tap **More**, then **Library**, then the exercise.
2. Scroll to the bottom and tap **Archive**, then **Archive** again.

- Past workouts and routines keep it. It just leaves the list you pick from.

### Bring back an archived exercise

1. Tap **More**, then **Library**, and tick **Archived**.
2. Tap the exercise, scroll to the bottom and tap **Unarchive**.

## Rest timer (rest)

The rest timer starts when you log a set and shows at the top of the workout.

- Tap **−15 s** or **+15 s** to change it, or **Skip** to end it.
- iPhone web apps can't alert you while the phone is locked or the app is in the background, so the timer chimes only while the app is on screen. When you come back, it shows how long ago rest ended.

### Change the rest time

- For all exercises: tap **More**, **Settings**, then **Default rest**.
- For one exercise in this workout: tap **⋯** on its card and choose **Set rest time**.
- For an exercise in a routine: set its **Rest** on the routine's screen.
- **More**, **Settings** also has the rest timer's other choices, like **Rest after warm-up sets** and **Play a chime when rest ends**.

## Backup and restore (backup)

Your data lives only on this phone.

### Back up

1. Tap **More**, then **Backup & export**.
2. Tap **Back up now (JSON)**.
3. Save the file to Files or iCloud Drive.

- The app reminds you after the days set in **More**, **Settings**, **Remind me to back up after**.

### Restore a backup

1. Tap **More**, then **Backup & export**.
2. Under **Restore from backup**, tap **Choose a backup file** and pick it.
3. Check the preview, then tap **Replace all my data**, or **Cancel**.
4. Changed your mind? Tap **Undo last restore**.

- A backup from a newer version is refused: update the app first.
- New phone: back up on the old one, restore on the new one.

## CSV export (csv)

### Export a spreadsheet file

1. Tap **More**, then **Backup & export**.
2. Tap **Export sets (CSV)**.

- One row per set or cardio piece, finished workouts only. It's for spreadsheets, R or Python, and can't be restored.
- rir is empty when you didn't enter it.
- When weight_means is each, the total is weight × 2. When sides is unilateral, reps are per side.
- logged_at is when the set was first logged and never changes.
- The full column list is in the user guide in the project's README on GitHub.

## Data (data)

### See your training data

1. Tap **More**, then **Data**.

- It shows your hard sets per muscle for this week and the three before, and each lift you've done at least twice with its best set from the last few sessions. It's worked out on this phone.

## Update the app (update)

### Get a new version

1. When **Update ready: Reload** appears at the top, tap **Reload**.

- The app never reloads by itself. While a workout is open, the message waits until you finish or discard it.
- The version number is at the bottom of Help and of **More**, **Settings**.

## Files to touch

`src/app/help/helpContent.ts`, `src/app/help/HelpScreen.tsx`, `src/app/help/Help.test.tsx`, `src/ui/styles/components.css` (the `.help-section` rules), `README.md` (the "User guide" only), `src/app/components/InstallHint.tsx`, `src/app/components/InstallHint.test.tsx` (only if it checks the changed line), your STATUS.md row. No new npm packages.

## Done when

- Help shows the eleven sections in the order above, all closed, each with its headings, steps and lists word for word.
- Every `**...**` shows as bold, and no Help text shows a literal `**`.
- README's user guide says the same things in the same words (plus its longer CSV part).
- The install banner reads the new line.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.
- In the pull request, list any Help line you found that doesn't match the app while building (a label spelled differently, a button in another place). Fix the Help line to match the app, not the app to match Help, and say which.

## iPhone check (after it goes live; copy it into the pull request)

1. Open **More**, **Help**. Eleven sections are listed, all closed.
2. Open **Routines**. It has headings like **Archive a routine**, with numbered steps and button names in bold.
3. Follow **Archive a routine** on a test routine, step by step, without hunting. Then follow **Bring back an archived routine**.
4. Follow **Pause a workout** in a test workout: the ⋯ it names is the right one.
5. Follow **Add your own exercise**, then archive it with **Archive an exercise**.
6. Check one section in dark mode: the headings and bold read clearly, with no sideways scroll.

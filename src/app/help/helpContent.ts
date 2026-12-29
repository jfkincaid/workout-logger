// The in-app Help text. It mirrors the "User guide" in README.md: when the app
// changes, update both together (same facts, same button names). README has the
// full detail; Help is the short version for reading on a phone between sets.
// How to write it: the "Help text" rule in CLAUDE.md. `**word**` shows as bold.

export type HelpBlock =
  | { kind: 'text'; text: string }
  | { kind: 'heading'; text: string } // one thing to do, inside a section
  | { kind: 'steps'; items: readonly string[] } // numbered
  | { kind: 'list'; items: readonly string[] }; // bulleted

export interface HelpSection {
  id: string;
  title: string;
  blocks: readonly HelpBlock[];
}

export const HELP_SECTIONS: readonly HelpSection[] = [
  {
    id: 'install',
    title: 'Install',
    blocks: [
      { kind: 'heading', text: 'Put the app on your Home Screen' },
      {
        kind: 'steps',
        items: [
          'In **Safari**, open jfkincaid.github.io/workout-logger. It must be Safari.',
          'Tap **⋯** at the right of the address bar, then **Share**. On older iPhones, tap **Share** at the bottom of the screen instead.',
          'Scroll down the list and tap **Add to Home Screen**.',
          'If you see **Open as Web App**, leave it on. Tap **Add**.',
          'From now on, open the app from its Home Screen icon.',
        ],
      },
      {
        kind: 'list',
        items: [
          'A Safari tab and the Home Screen app keep separate data.',
          'After one visit the app works offline, even in airplane mode.',
          'Deleting the Home Screen icon deletes your data, and iOS can clear it when the phone is short on space. Back up often.',
        ],
      },
    ],
  },
  {
    id: 'log',
    title: 'Log a workout',
    blocks: [
      { kind: 'heading', text: 'Start a workout' },
      {
        kind: 'steps',
        items: [
          'On the **Log** tab, tap **New workout**. To start from a routine, tap **Use** beside it.',
          'The top of the screen reads **Not started**, so you can add exercises before the clock runs.',
          'When you begin, scroll to the bottom and tap **Start workout**. Logging your first set starts it too.',
        ],
      },
      { kind: 'heading', text: 'Add an exercise' },
      {
        kind: 'steps',
        items: [
          'Scroll to the bottom of the workout and tap **Add exercise**.',
          'Type in **Search**, or narrow the list with **All**, **Strength** or **Cardio** and the **Equipment** and **Muscle** buttons.',
          'Tap the exercise to add it.',
        ],
      },
      { kind: 'heading', text: 'Log a set' },
      {
        kind: 'steps',
        items: [
          "On the exercise's card, check **Weight** and **Reps**. They start with last time's numbers, warm-ups first.",
          "Tap **Warm-up** if it's a warm-up. If you like, tap how many more reps you could have done (**RIR**, 0 to 5), or **–** for none.",
          'Tap **Log set**. The set is saved at once and the rest timer starts.',
        ],
      },
      { kind: 'heading', text: 'Finish an exercise' },
      {
        kind: 'steps',
        items: [
          "Tap **Done** at the top right of the exercise's card. It shrinks to one line at the top of the workout.",
          'To open it again, tap that line.',
        ],
      },
      { kind: 'heading', text: 'Finish the workout' },
      {
        kind: 'steps',
        items: [
          'Scroll to the bottom and tap **Finish workout**, then **Finish**.',
          "If you changed a routine's exercises, tap **Save to routine** or **Keep routine as is**.",
          'Tap a number from 0 to 10 for how hard the whole workout was, or **Not now**.',
          'A **Workout finished** message shows for about 8 seconds. Finished too early? Tap **Resume** on it.',
        ],
      },
      {
        kind: 'list',
        items: [
          'To stop the 0 to 10 question, go to **More**, **Settings** and turn off **Ask how hard each workout was**.',
          'A workout left open for 12 hours asks whether to **Finish**, **Keep going** or **Discard**.',
        ],
      },
    ],
  },
  {
    id: 'change',
    title: 'Change a workout',
    blocks: [
      { kind: 'heading', text: 'Edit or delete a set' },
      {
        kind: 'steps',
        items: [
          "Tap the logged set on the exercise's card.",
          'Change the numbers and tap **Save**. Or tap **Delete**, then **Delete** again.',
        ],
      },
      { kind: 'heading', text: 'Move, swap or remove an exercise' },
      {
        kind: 'steps',
        items: [
          "Tap **⋯** on the exercise's card, next to **Done**.",
          'Tap **Move up**, **Move down**, **Swap exercise** or **Remove**.',
        ],
      },
      {
        kind: 'list',
        items: [
          '**Swap exercise** shows only until you log a set. After that the menu offers **Add another exercise after this one**.',
        ],
      },
      { kind: 'heading', text: 'Add a note to an exercise' },
      {
        kind: 'steps',
        items: [
          "Tap **⋯** on the exercise's card, then **Add note** (or **Edit note**).",
          "Type the note and tap **Save**. It shows in grey under the exercise's name, and in the CSV.",
        ],
      },
      { kind: 'heading', text: 'Pause a workout' },
      {
        kind: 'steps',
        items: [
          'Tap **⋯** at the top right of the screen, next to the clock (not the ⋯ on an exercise card).',
          "Tap **Pause workout**. The clock and rest timer stop, and the paused minutes don't count.",
          'To go on, tap **Resume** in the yellow **Paused** bar, or just log your next set.',
        ],
      },
      { kind: 'list', items: ['**Pause workout** shows only once the workout has started.'] },
      { kind: 'heading', text: 'Rename or discard a workout' },
      {
        kind: 'list',
        items: [
          'To rename it, tap its name at the top, type the new name and tap **Save**.',
          'To throw it away, tap **⋯** at the top right, then **Discard workout**, then **Discard**. Its sets are deleted too.',
        ],
      },
      { kind: 'heading', text: 'Resume a finished workout' },
      {
        kind: 'steps',
        items: [
          'On the **History** tab, tap the workout.',
          'Tap **Resume workout**, next to **Edit** near the top.',
        ],
      },
      {
        kind: 'list',
        items: ['It shows for 12 hours after Finish, and only when no other workout is open.'],
      },
      { kind: 'heading', text: 'Fix a past workout' },
      {
        kind: 'steps',
        items: [
          'On the **History** tab, tap the workout. Or on **Calendar**, tap the day, then the workout.',
          'Tap **Edit** near the top.',
          "Change the name, start time or notes and tap **Save details**. Tap a set to change it, or use an exercise's **⋯**.",
          "Tap **Done** (where **Edit** was) when you've finished.",
        ],
      },
      { kind: 'heading', text: 'Rate a workout later' },
      {
        kind: 'steps',
        items: [
          'On the **History** tab, tap the workout.',
          'Tap **Effort**, under the date, then a number from 0 to 10.',
        ],
      },
      { kind: 'heading', text: 'Delete a workout' },
      {
        kind: 'list',
        items: [
          'On the **History** tab, swipe the workout left, tap **Delete**, then **Delete workout**.',
          'Or open it, tap **Edit**, scroll to the bottom and tap **Delete workout**.',
        ],
      },
    ],
  },
  {
    id: 'cardio',
    title: 'Cardio',
    blocks: [
      { kind: 'text', text: 'Cardio exercises, like Walk (Treadmill), log time instead of sets.' },
      {
        kind: 'list',
        items: [
          "The app doesn't show machine calories: studies of elliptical trainers found their readouts often run high.",
          'To add your own cardio, like a jump rope, see **Exercises**.',
        ],
      },
      { kind: 'heading', text: 'Log a piece by typing it' },
      {
        kind: 'steps',
        items: [
          'Add a cardio exercise with **Add exercise** (tap **Cardio** to see only cardio).',
          'On its card, type **Min** and **Sec**. If you like, add **Miles**, the machine settings and **Effort (0–10)**.',
          'Tap **Log**.',
        ],
      },
      { kind: 'heading', text: 'Let the app time it' },
      {
        kind: 'steps',
        items: [
          'On the cardio card, tap **Start** when you begin.',
          'Tap **Stop** when you finish. For intervals, tap **Next** to end this piece and start the next at once.',
        ],
      },
      {
        kind: 'list',
        items: [
          '**Cancel** under the clock throws the timer away.',
          "The timer keeps the right time if the phone locks, but can't alert you on the lock screen.",
        ],
      },
      { kind: 'heading', text: 'Add intervals' },
      {
        kind: 'list',
        items: [
          'After the first piece, tap **Add interval** for the next one.',
          'Tap **Repeat last 2** to add your last two pieces again.',
        ],
      },
      { kind: 'heading', text: 'Log boxing rounds' },
      {
        kind: 'steps',
        items: [
          '**Log** tab: tap **Add exercise**, tap **Cardio**, then pick a boxing exercise, like **Boxing (Pads)**.',
          "On its card, type **Rounds**, then each round's **Min** and **Sec**. The time starts at 3:00, then fills in from your last round.",
          'Tap **Log**. The card lists Round 1, Round 2 and so on, with the total time worked.',
        ],
      },
      {
        kind: 'list',
        items: [
          '**Add round** opens the boxes for one more round. **Repeat last round** adds a copy of your last round.',
          '**Boxing (Sparring)** keeps sparring apart from bag and pad work.',
        ],
      },
      { kind: 'heading', text: 'Time a round' },
      {
        kind: 'steps',
        items: [
          'On the boxing card, tap **Time a round** under **Log** at the bell.',
          'Tap **Stop** when the round ends. The rest between rounds stays out, so the total is time worked.',
          'For the next round, tap **Add round**, then **Time a round** again.',
        ],
      },
      {
        kind: 'list',
        items: [
          '**Cancel** under the clock throws that round away.',
          'Forgot to tap **Stop**? Tap the round in the list to fix its time.',
        ],
      },
      { kind: 'heading', text: 'Choose how to log boxing' },
      {
        kind: 'list',
        items: [
          "**Type all rounds after the session:** quickest, with no phone in your gloves. Each round keeps the time you typed it, so it can't be lined up with heart rate from your watch.",
          '**Type each round during the rest:** keeps a running count, but a one-minute rest is short with gloves on.',
          "**Time each round:** saves when each round started and ended, so the CSV export can line rounds up with your watch's heart rate and show your rest. It means touching the phone at every bell.",
          "**Rate each round:** turn on **Rate each boxing round** in **More**, **Settings**. It shows how hard rounds got as you tired, but studies haven't tested it as a measure of training load, and ratings given later from memory are weaker.",
          '**Rate the whole session:** the 0 to 10 question after **Finish**. This is the measure research supports for boxing, so answer it even if you skip the rest.',
        ],
      },
    ],
  },
  {
    id: 'routines',
    title: 'Routines',
    blocks: [
      { kind: 'text', text: 'A routine is a saved list of exercises to start a workout from.' },
      { kind: 'heading', text: 'Make a routine' },
      {
        kind: 'steps',
        items: [
          'On the **Routines** tab, tap **New routine**.',
          'Type a name and tap **Create**.',
          "On the routine's screen, tap **Add exercise** for each exercise. Fill in **Sets**, **Reps** and **Rest** if you like.",
        ],
      },
      { kind: 'heading', text: 'Start a workout from a routine' },
      {
        kind: 'list',
        items: [
          'Tap **Use** beside the routine, on the **Routines** tab or the **Log** tab.',
          'If you change its exercises during the workout, Finish asks whether to save the changes to the routine.',
        ],
      },
      { kind: 'heading', text: 'Change a routine' },
      {
        kind: 'steps',
        items: [
          "On the **Routines** tab, tap the routine's name or **Edit**.",
          'Change the name or targets, use the up and down arrows to reorder, tap **Remove**, or tap **Add exercise**. Changes save as you go.',
        ],
      },
      { kind: 'heading', text: 'Copy a routine' },
      {
        kind: 'steps',
        items: [
          "On the **Routines** tab, tap the routine's **Edit**.",
          'Scroll to the bottom and tap **Duplicate routine**.',
        ],
      },
      { kind: 'heading', text: 'Archive a routine' },
      {
        kind: 'steps',
        items: [
          "On the **Routines** tab, tap the routine's **Edit**.",
          'Scroll to the bottom and tap **Archive routine**.',
          "Tap **Archive**. Your past workouts don't change.",
        ],
      },
      { kind: 'heading', text: 'Bring back an archived routine' },
      {
        kind: 'steps',
        items: [
          'On the **Routines** tab, tick **Show archived**, under **New routine**. It shows only when a routine is archived.',
          "Tap the archived routine's **Edit**.",
          'Scroll to the bottom and tap **Unarchive routine**.',
        ],
      },
    ],
  },
  {
    id: 'exercises',
    title: 'Exercises',
    blocks: [
      { kind: 'heading', text: 'Add your own exercise' },
      {
        kind: 'steps',
        items: [
          'Tap **More**, then **Library**.',
          'Tap **Create custom exercise**, under the search and filters.',
          'Choose **Strength** or **Cardio**, type the name and pick its details.',
          'Scroll to the bottom and tap **Create exercise**.',
        ],
      },
      { kind: 'heading', text: "See an exercise's history" },
      {
        kind: 'list',
        items: [
          'On the **History** tab, tap **Exercises** at the top, then the exercise.',
          'Or in **Library**, tap the exercise, then **History**.',
        ],
      },
      { kind: 'heading', text: 'Archive an exercise' },
      {
        kind: 'steps',
        items: [
          'Tap **More**, then **Library**, then the exercise.',
          'Scroll to the bottom and tap **Archive**, then **Archive** again.',
        ],
      },
      {
        kind: 'list',
        items: ['Past workouts and routines keep it. It just leaves the list you pick from.'],
      },
      { kind: 'heading', text: 'Bring back an archived exercise' },
      {
        kind: 'steps',
        items: [
          'Tap **More**, then **Library**, and tick **Archived**.',
          'Tap the exercise, scroll to the bottom and tap **Unarchive**.',
        ],
      },
    ],
  },
  {
    id: 'rest',
    title: 'Rest timer',
    blocks: [
      {
        kind: 'text',
        text: 'The rest timer starts when you log a set and shows at the top of the workout.',
      },
      {
        kind: 'list',
        items: [
          'Tap **−15 s** or **+15 s** to change it, or **Skip** to end it.',
          "iPhone web apps can't alert you while the phone is locked or the app is in the background, so the timer chimes only while the app is on screen. When you come back, it shows how long ago rest ended.",
        ],
      },
      { kind: 'heading', text: 'Change the rest time' },
      {
        kind: 'list',
        items: [
          'For all exercises: tap **More**, **Settings**, then **Default rest**.',
          'For one exercise in this workout: tap **⋯** on its card and choose **Set rest time**.',
          "For an exercise in a routine: set its **Rest** on the routine's screen.",
          "**More**, **Settings** also has the rest timer's other choices, like **Rest after warm-up sets** and **Play a chime when rest ends**.",
        ],
      },
    ],
  },
  {
    id: 'backup',
    title: 'Backup and restore',
    blocks: [
      { kind: 'text', text: 'Your data lives only on this phone.' },
      { kind: 'heading', text: 'Back up' },
      {
        kind: 'steps',
        items: [
          'Tap **More**, then **Backup & export**.',
          'Tap **Back up now (JSON)**.',
          'Save the file to Files or iCloud Drive.',
        ],
      },
      {
        kind: 'list',
        items: [
          'The app reminds you after the days set in **More**, **Settings**, **Remind me to back up after**.',
        ],
      },
      { kind: 'heading', text: 'Restore a backup' },
      {
        kind: 'steps',
        items: [
          'Tap **More**, then **Backup & export**.',
          'Under **Restore from backup**, tap **Choose a backup file** and pick it.',
          "Check the preview. To keep a copy of what's on the phone now, tap **Back up this phone first**. Then tap **Replace all my data**, or **Cancel**.",
          'Changed your mind? Tap **Undo last restore**.',
        ],
      },
      {
        kind: 'list',
        items: [
          'A backup from a newer version is refused: update the app first.',
          'New phone: back up on the old one, restore on the new one.',
          'Restore only backups you made yourself or got from someone you trust. Restoring replaces everything on this phone.',
        ],
      },
    ],
  },
  {
    id: 'csv',
    title: 'CSV export',
    blocks: [
      { kind: 'heading', text: 'Export a spreadsheet file' },
      {
        kind: 'steps',
        items: ['Tap **More**, then **Backup & export**.', 'Tap **Export sets (CSV)**.'],
      },
      {
        kind: 'list',
        items: [
          "One row per set or cardio piece, finished workouts only. It's for spreadsheets, R or Python, and can't be restored.",
          "rir is empty when you didn't enter it.",
          'When weight_means is each, the total is weight × 2. When sides is unilateral, reps are per side.',
          'logged_at is when the set was first logged and never changes.',
          "A name or note that starts with =, +, - or @ gets a ' in front, so spreadsheets show it as text.",
          "The full column list is in the user guide in the project's README on GitHub.",
        ],
      },
    ],
  },
  {
    id: 'data',
    title: 'Data',
    blocks: [
      { kind: 'heading', text: 'See your training data' },
      { kind: 'steps', items: ['Tap **More**, then **Data**.'] },
      {
        kind: 'list',
        items: [
          "It shows your hard sets per muscle for this week and the three before, and each lift you've done at least twice with its best set from the last few sessions. It's worked out on this phone.",
        ],
      },
    ],
  },
  {
    id: 'update',
    title: 'Update the app',
    blocks: [
      { kind: 'heading', text: 'Get a new version' },
      {
        kind: 'steps',
        items: ['When **Update ready: Reload** appears at the top, tap **Reload**.'],
      },
      {
        kind: 'list',
        items: [
          'The app never reloads by itself. While a workout is open, the message waits until you finish or discard it.',
          'The version number is at the bottom of Help and of **More**, **Settings**.',
        ],
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Security and privacy',
    blocks: [
      {
        kind: 'text',
        text: 'Your workouts are stored only on this phone, inside the app. Nothing is sent anywhere, and there is no account and no tracking.',
      },
      {
        kind: 'text',
        text: 'The app has no lock of its own, so anyone who can unlock your phone can see your history. Backup and CSV files are plain files that anyone can read, so share them only with people you trust.',
      },
      {
        kind: 'text',
        text: 'Restore only backups you made yourself or got from someone you trust. Restoring replaces everything on this phone. **Undo last restore** on the Backup & export screen brings back what you had.',
      },
      {
        kind: 'text',
        text: 'The official app is only at jfkincaid.github.io/workout-logger. Copies at other addresses are not this app and may not be safe.',
      },
      {
        kind: 'text',
        text: 'The app never asks for payment details.',
      },
    ],
  },
];

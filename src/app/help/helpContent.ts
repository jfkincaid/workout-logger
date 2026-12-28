// The in-app Help text. It mirrors the "User guide" in README.md: when the app
// changes, update both together (same facts, same button names). README has the
// full detail; Help is the short version for reading on a phone between sets.

export type HelpBlock =
  | { kind: 'text'; text: string }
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
      {
        kind: 'steps',
        items: [
          'Open jfkincaid.github.io/workout-logger in Safari. It must be Safari.',
          'Tap Share, then Add to Home Screen, then Add.',
          'Always open the app from the new home screen icon.',
        ],
      },
      {
        kind: 'list',
        items: [
          'A Safari tab and the home screen app keep separate data.',
          'After one visit the app works offline, even in airplane mode.',
          'Deleting the home screen icon deletes your data, and iOS can clear it when the phone is short on space. Back up often.',
        ],
      },
    ],
  },
  {
    id: 'log',
    title: 'Log a workout',
    blocks: [
      {
        kind: 'steps',
        items: [
          'On Log, tap New workout, or Use beside a routine. Add exercises at your own pace: the clock starts when you tap Start workout, or when you log your first set.',
          'Tap Add exercise and pick one. Add your own in Library. Narrow the list with All, Strength or Cardio, and the Equipment and Muscle menus.',
          "Enter weight and reps, and RIR (reps in reserve) if you like. Tap Log set. Each set is saved the moment you tap. Each new set starts with last time's numbers in order, warm-ups first.",
          'The ⋯ menu moves, swaps or removes an exercise or sets its rest. Tap a logged set to edit or delete it. Tap Done when an exercise is finished.',
          'Tap Finish workout at the bottom to save the workout.',
        ],
      },
      {
        kind: 'text',
        text: "Need a break? Open the ⋯ menu and tap Pause workout: the clock and rest timer stop and the minutes don't count. Tap Resume, or just log your next set. Finished too early? Tap Resume on the finished message, or Resume workout on the workout in History, within 12 hours.",
      },
      {
        kind: 'text',
        text: "After Finish you can rate how hard the whole workout was, from 0 to 10. Tap Not now to skip, or rate it later on the workout's page in History. Settings can turn the question off.",
      },
      {
        kind: 'text',
        text: "To jot something down, like a seat setting, tap ⋯ on an exercise and choose Add note. The note shows under the exercise's name and in the CSV.",
      },
      {
        kind: 'text',
        text: 'History and Calendar show finished workouts. Tap one to see it or fix a number. In History, swipe a workout left to delete it.',
      },
    ],
  },
  {
    id: 'cardio',
    title: 'Cardio',
    blocks: [
      {
        kind: 'text',
        text: "Cardio exercises, like Walk (Treadmill), log time instead of sets. Type the minutes, and if you like the miles, a machine setting and how hard it felt from 0 to 10, then tap Log. Or tap Start when you begin and Stop when you finish, and the app times it. For intervals, tap Next to start the next one straight away. The timer keeps the right time if the phone locks, but can't alert you on the lock screen. For intervals, tap Add interval after the first piece, or Repeat last 2 to add another round. The app doesn't show machine calories: studies of elliptical trainers found their readouts often run high. For boxing, log each round as one piece and leave out the rest between rounds, so the total is time worked. Boxing (Sparring) keeps sparring rounds apart from bag and pad work. To add your own, like a jump rope, make a new exercise in the Library and pick Cardio.",
      },
    ],
  },
  {
    id: 'routines',
    title: 'Routines',
    blocks: [
      {
        kind: 'text',
        text: 'A routine is a saved list of exercises. Make one on the Routines tab, then tap Use to start a workout from it. To change or archive a routine, tap its name or Edit. If you change the exercises during the workout, the app asks whether to save the changes to the routine.',
      },
      {
        kind: 'text',
        text: "To put away a routine you don't use, tap Edit, then Archive routine. To bring it back, turn on Show archived on the Routines tab, tap the routine's Edit, then Unarchive routine.",
      },
    ],
  },
  {
    id: 'rest',
    title: 'Rest timer',
    blocks: [
      {
        kind: 'text',
        text: 'The timer starts when you log a set. Set the default in Settings, and a different time for any exercise from its ⋯ menu.',
      },
      {
        kind: 'text',
        text: "iPhone web apps can't alert you while the phone is locked or the app is in the background, so the timer chimes only while the app is on screen. When you come back, it shows how long ago rest ended.",
      },
    ],
  },
  {
    id: 'backup',
    title: 'Backup and restore',
    blocks: [
      {
        kind: 'text',
        text: 'Your data lives only on this phone. Go to More, then Backup & export.',
      },
      {
        kind: 'list',
        items: [
          'Back up now (JSON) makes one file with all your data. Save it to Files or iCloud Drive.',
          'Back up regularly. The app reminds you after the days set in Settings.',
          'To restore, tap Choose a backup file. You see a preview first. Only Replace all my data changes anything, and Undo last restore puts your old data back.',
          'A backup from a newer version is refused: update the app first.',
          'New phone: export on the old one, restore on the new one.',
        ],
      },
    ],
  },
  {
    id: 'csv',
    title: 'CSV export',
    blocks: [
      {
        kind: 'text',
        text: "Export sets (CSV), also on Backup & export, makes a spreadsheet file: one row per set, finished workouts only. It is for spreadsheets, R or Python, and can't be restored.",
      },
      {
        kind: 'list',
        items: [
          "rir is empty when you didn't enter it.",
          'When weight_means is each, the total is weight × 2.',
          'When sides is unilateral, reps are per side.',
          'logged_at is when the set was first logged and never changes.',
        ],
      },
      {
        kind: 'text',
        text: "The full column list is in the user guide in the project's README on GitHub.",
      },
    ],
  },
  {
    id: 'data',
    title: 'Data',
    blocks: [
      {
        kind: 'text',
        text: "More, then Data, shows your hard sets per muscle for this week and the three weeks before, worked out on this phone. It also lists each lift you've done at least twice, with its best set from each of the last few sessions.",
      },
    ],
  },
  {
    id: 'update',
    title: 'Update the app',
    blocks: [
      {
        kind: 'text',
        text: "When a new version is ready, an Update ready: Reload message appears. Tap Reload. The app never reloads by itself, and during a workout the message waits until you're back on the start screen.",
      },
      {
        kind: 'text',
        text: 'The version number is at the bottom of Help and of Settings.',
      },
    ],
  },
];

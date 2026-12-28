# Fix 25a: Safeguards before a restore replaces your data

Follow-up from the security review (Joel, 2026-12-28, "Write the plan"). Restore replaces everything on the phone. The screen says so and keeps an undo copy, but a file someone sends you ("restore this to get my program") could still wipe your history, and a second restore replaces the first undo copy. This fix makes it easy to keep a copy first and says plainly what will be lost.
Depends on: 41b (each must show `done` in STATUS.md).

Screen text, one button and Help only. No data change, no service change, no plugin API change, no new npm packages.

## The design

In the restore preview on **Backup & export**, after the two count lines and the unfinished-workout warning:

- When the file has fewer workouts than the phone, a warning line (`role="alert"`): **This backup has N workouts and this phone has M. Restoring removes the workouts that aren't in the file.** (Use "workout" for 1.)
- A button **Back up this phone first**, above **Replace all my data**. It does exactly what **Back up now (JSON)** does (the same function, the same toast and "Last backup" update), and leaves the preview open.
- **Replace all my data**'s confirm message, when an undo copy already exists, ends with: **Your earlier undo copy will be replaced.**

## Read first, and only these

- `src/plugins/backup/BackupScreen.tsx`
- `src/plugins/backup/BackupScreen.test.tsx`
- `src/app/help/helpContent.ts`: the `backup` section, and `README.md`: the "Backup and restore" part of the User guide

Open other files only if a check fails, and name them in the pull request.

## Build

1. **`BackupScreen.tsx`** as in The design. Reuse `backUpNow()` for the new button; disable it while `busy`, like the others. `canUndo` already says whether an undo copy exists.
2. **Help and README**, "Restore a backup" steps, in both, following the "Help text" rules in CLAUDE.md. Step 3 becomes:
   "Check the preview. To keep a copy of what's on the phone now, tap **Back up this phone first**. Then tap **Replace all my data**, or **Cancel**."
   Add to the list after the steps: "Restore only backups you made yourself or got from someone you trust. Restoring replaces everything on this phone."

## Files to touch

`src/plugins/backup/BackupScreen.tsx`, `src/plugins/backup/BackupScreen.test.tsx`, `src/app/help/helpContent.ts`, `README.md`, your STATUS.md row.

## Done when

New tests in `BackupScreen.test.tsx`:

- A file with 2 workouts while the phone has 5 shows "This backup has 2 workouts and this phone has 5"; a file with 5 or more shows no such line.
- **Back up this phone first** calls `createBackupBlob` and `shareOrDownload` once, and the preview stays open.
- With an undo copy saved, the confirm message ends with "Your earlier undo copy will be replaced."; without one, it doesn't.

And no test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. **More**, then **Backup & export**. Under **Restore from backup**, tap **Choose a backup file** and pick an older backup with fewer workouts than the phone has now.
2. The preview says how many workouts each has and that restoring removes the ones that aren't in the file.
3. Tap **Back up this phone first** and save the file. The preview is still there.
4. Tap **Cancel**. Nothing changes.
5. Open **Help**, **Backup and restore**: the steps name **Back up this phone first**.

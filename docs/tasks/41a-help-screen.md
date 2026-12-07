# Task 41a: Built-in Help screen

Milestone 9: iPhone polish and version 1.0
Depends on: 41 (must show `done` in STATUS.md)

A planned addition (Joel, 2026-12-07), not a fix. Task 41 put the user guide in `README.md`, but nothing in the app shows it, and in the gym there is often no signal. It is numbered 41a because it follows task 41's guide. It is a follow-up row, so `/next-task` builds it before the milestone 9 review.

## The design

- **More** gets a **Help** row, the last row in the list (after Library, Settings and the plugin rows such as Backup & export), styled exactly like them: full width, `›` chevron, class `more-list__row`.
- **Help** is a screen at `#/help` with a back link to More (the same `back-link` markup as the Library screen), the heading "Help", and seven sections: Install, Log a workout, Routines, Rest timer, Backup and restore, CSV export, Update the app.
- Each section is a native `<details>` with a `<summary>` heading. All start closed. Tapping a heading opens or closes it, with no JavaScript of our own. Plain headings and short text, no images, no icons, no links.
- The words live in one source file, `src/app/help/helpContent.ts`. Nothing is fetched: the app makes no network requests (section 9, rule 7) and the Content Security Policy forbids it. The text is part of the built app, so it works offline like every other screen.
- At the bottom: `Workout Logger version 1.0.0`, read from `package.json` the same way the Settings screen does.
- Clean and simple is a guiding principle: no search, no "was this helpful", no expand-all button.

## Read first, and only these

- `docs/architecture.md`: sections 3.3 and 9
- `README.md`: the "User guide" section
- `src/app/router.ts`, `src/app/router.test.ts`
- `src/app/back.ts`, `src/app/back.test.ts`
- `src/app/App.tsx`
- `src/app/screens/MoreScreen.tsx`
- `src/app/screens/LibraryScreen.tsx` (lines 50 to 60 only, for the back link and heading)
- `src/app/screens/SettingsScreen.tsx` (only the `package.json` import at the top and the version line near the end)
- `src/app/pluginUi.test.tsx` (only the `mount` helper and the first test, as the pattern for mounting the whole app and changing the hash)
- `src/ui/styles/components.css` (only the "More" rows and "Back link" blocks)

Open other files only if a check fails, and name them in the pull request.

## Build

### 1. Route

- `router.ts`: add `{ name: 'help' }` to `Route`, and parse `#/help` (exactly one part) to it. `routePath` already sends it to `/more`, so the More tab stays highlighted.
- `back.ts`: `help` goes back like `library` and `settings`: `{ fallback: '/more', useHistory: false }`. That makes the left-edge swipe (task 37e) return to More.
- `App.tsx`: render `<HelpScreen />` for `help`.

### 2. The words (`src/app/help/helpContent.ts`, new)

Plain TypeScript, no imports. Export:

```ts
export type HelpBlock =
  | { kind: 'text'; text: string }
  | { kind: 'steps'; items: readonly string[] }   // numbered
  | { kind: 'list'; items: readonly string[] };   // bulleted

export interface HelpSection {
  id: string;        // 'install', 'log', 'routines', 'rest', 'backup', 'csv', 'update'
  title: string;
  blocks: readonly HelpBlock[];
}

export const HELP_SECTIONS: readonly HelpSection[] = [ /* the seven below, in this order */ ];
```

Strings are plain text: no Markdown, no HTML. Open the file with this comment:

```ts
// The in-app Help text. It mirrors the "User guide" in README.md: when the app
// changes, update both together (same facts, same button names). README has the
// full detail; Help is the short version for reading on a phone between sets.
```

Use this text. Change a word only where the app's own button name differs, and say so in the pull request.

**Install**
- steps: "Open jfkincaid.github.io/workout-logger in Safari. It must be Safari." / "Tap Share, then Add to Home Screen, then Add." / "Always open the app from the new home screen icon."
- list: "A Safari tab and the home screen app keep separate data." / "After one visit the app works offline, even in airplane mode." / "Deleting the home screen icon deletes your data, and iOS can clear it when the phone is short on space. Back up often."

**Log a workout**
- steps: "On Log, tap Start empty workout, or start from a routine." / "Tap Add exercise and pick one. Add your own in Library." / "Enter weight and reps, and RIR (reps in reserve) if you like. Tap Log set. Each set is saved the moment you tap." / "The ⋯ menu moves, swaps or removes an exercise or sets its rest. Tap a logged set to edit or delete it. Tap Done when an exercise is finished." / "Tap Finish at the top to save the workout."
- text: "History and Calendar show finished workouts. Tap one to see it or fix a number. In History, swipe a workout left to delete it."

**Routines**
- text: "A routine is a saved list of exercises. Make one on the Routines tab, then tap Start. If you change the exercises during the workout, the app asks whether to save the changes to the routine."

**Rest timer**
- text: "The timer starts when you log a set. Set the default in Settings, and a different time for any exercise from its ⋯ menu."
- text: "iPhone web apps can't alert you while the phone is locked or the app is in the background, so the timer chimes only while the app is on screen. When you come back, it shows how long ago rest ended."

**Backup and restore**
- text: "Your data lives only on this phone. Go to More, then Backup & export."
- list: "Back up now (JSON) makes one file with all your data. Save it to Files or iCloud Drive." / "Back up regularly. The app reminds you after the days set in Settings." / "To restore, tap Choose a backup file. You see a preview first. Only Replace all my data changes anything, and Undo last restore puts your old data back." / "A backup from a newer version is refused: update the app first." / "New phone: export on the old one, restore on the new one."

**CSV export**
- text: "Export sets (CSV), also on Backup & export, makes a spreadsheet file: one row per set, finished workouts only. It is for spreadsheets, R or Python, and can't be restored."
- list: "rir is empty when you didn't enter it." / "When weight_means is each, the total is weight × 2." / "When sides is unilateral, reps are per side." / "logged_at is when the set was first logged and never changes."
- text: "The full column list is in the user guide in the project's README on GitHub."

**Update the app**
- text: "When a new version is ready, an Update ready: Reload message appears. Tap Reload. The app never reloads by itself, and during a workout the message waits until you're back on the start screen."
- text: "The version number is at the bottom of Help and of Settings."

### 3. The screen (`src/app/help/HelpScreen.tsx`, new)

- `<section>` with `<h2>Help</h2>`, then the back link (`<a class="back-link" href="#/more">`, `‹` hidden from screen readers, text "More"), as on the Library screen.
- One `<details class="help-section">` per section in `HELP_SECTIONS`, with `<summary>` showing the title. Inside: `text` as `<p>`, `steps` as `<ol>`, `list` as `<ul>`.
- At the end: `<p class="help-version"><small>Workout Logger version {appVersion}</small></p>`, with `appVersion` imported from `package.json` as in `SettingsScreen.tsx`.
- Imports only `preact`, `src/ui` if needed, `./helpContent` and `package.json` (section 3.3: `src/app` may not import plugins or Dexie). No `fetch`, no images.

### 4. More (`MoreScreen.tsx`)

Add `<li><a class="more-list__row" href="#/help">Help<span aria-hidden="true">›</span></a></li>` as the last item, after the plugin rows.

### 5. Styles (`src/ui/styles/components.css`)

Add a small "Help" block using the existing tokens only (both themes come for free):
- `.help-section` rows separated by `1px solid var(--color-border)`, like the More list.
- `summary`: `min-height: var(--tap)`, flex with the title left and a muted `›` on the right (an `::after` is fine) that turns 90° when the section is open (`details[open] > summary::after`). Hide the default marker (`list-style: none` and `summary::-webkit-details-marker { display: none }`, which Safari needs).
- Body text at the normal 16 px size with comfortable line height, and a little space under each section's last block.
- `.help-version`: muted, centered, with space above.

### 6. README (`README.md`)

Under the `## User guide` heading add one line: "You can read this guide in the app too: More, then Help. Its text is in `src/app/help/helpContent.ts`; when you change one, change the other." In "Update the app", change "The version number is at the bottom of Settings." to "The version number is at the bottom of Settings and Help."

The README guide uses three button names the app doesn't show. Change them to the app's own words, so README and Help agree:
- "Log a workout", step 1: **Start workout** becomes **Start empty workout**.
- "Back up and restore": **Export a backup** becomes **Back up now (JSON)**.
- "Export to a spreadsheet (CSV)": begin with "**Export sets (CSV)**, also on Backup & export, makes" in place of "Backup & export also makes".

No other README changes.

## Files to touch

- `src/app/help/helpContent.ts` (new): the seven sections, the one place the Help words live.
- `src/app/help/HelpScreen.tsx` (new): draws the sections, back link and version.
- `src/app/help/Help.test.tsx` (new): the tests below.
- `src/app/router.ts`, `src/app/router.test.ts`: the `help` route.
- `src/app/back.ts`, `src/app/back.test.ts`: back and edge swipe go to More.
- `src/app/App.tsx`: render the screen.
- `src/app/screens/MoreScreen.tsx`: the Help row.
- `src/ui/styles/components.css`: the Help styles.
- `README.md`: the lines in step 6 (the pointer to Help, the version line and three button names).
- Your STATUS.md row.

No new npm packages. No change to `src/core`, `src/plugin-api`, `src/plugins`, stored data, backups or `index.html` (the Content Security Policy stays as it is).

## Done when

- `router.test.ts`: `#/help` parses to `{ name: 'help' }`; `#/help/x` falls back to Log; `routePath` of help is `/more`.
- `back.test.ts`: help's back target is `/more` without history.
- `Help.test.tsx`, mounting the whole app as `pluginUi.test.tsx` does:
  - **More opens Help:** on `#/more` the row "Help" is the last row and links to `#/help` (if jsdom doesn't follow a click on the link, check its `href` and set the hash yourself, as `pluginUi.test.tsx` does), and Help shows its heading.
  - **Every section:** each of the seven titles shows as a `summary`, in order, and every section starts closed.
  - **Open and close:** clicking a summary opens its section and clicking again closes it (if jsdom doesn't toggle `<details>` on a summary click, check the `open` attribute after setting it, and say so in the pull request).
  - **Version:** `Workout Logger version` plus the version from `package.json` shows at the bottom.
  - **Back:** the back link points to `#/more`, and following it shows More again.
  - **Content check:** every section has a non-empty title and at least one block, and ids are unique.
- `npm run check` (lint boundaries from section 3.3 included) and `npm run build` pass.

## iPhone check (after it goes live; copy it into the pull request)

1. Open the app from the home screen icon while online once, so it updates (tap Reload if the toast shows).
2. Turn on airplane mode. Go to More: Help is the last row, styled like Library and Settings.
3. Tap Help: seven closed sections and the version number at the bottom. Open and close two of them.
4. Tap More at the top to go back. Open Help again and swipe from the left edge: it returns to More.
5. Check Help in both light and dark mode. Turn airplane mode off.

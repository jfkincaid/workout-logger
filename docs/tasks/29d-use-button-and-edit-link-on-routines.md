# Fix 29d: Use button and an Edit link on routine rows

Follow-up after fix 29c (Joel, 2026-12-28, "Yes I like that"). Joel found the Routines tab unclear: the **Open** button sounds like it opens the routine, but it starts a workout from it, and nothing shows that tapping the routine's name opens it for editing or archiving. A chevron (›) was ruled out, because next to the button it reads as pointing at the button. An Edit button on every row was ruled out as clutter.
Depends on: 18i, 29c (each must show `done` in STATUS.md).

Labels, one small style rule, tests and help only. No data change, no service change, no new npm packages.

## The design

**Routines tab**, each row:

- **Left:** the routine's name, and under it the grey line with a small blue **Edit** at its end: **6 exercises · Edit** (an archived row: **Archived · 6 exercises · Edit**). The whole left area stays one link to the routine's screen, as today, so tapping the name or Edit opens it. Edit is a word inside that link, not a second link (a link inside a link isn't allowed), in `var(--color-accent)`.
- **Right:** the button that starts a workout from the routine reads **Use** instead of Open. Archived rows still have no button.
- No arrow or chevron.

**Log screen** (no workout open): each routine's button reads **Use** instead of Open, so the same button has the same name in both places. Log's routine rows stay as they are otherwise (the name isn't a link there).

**Help and README:**

- "Log a workout": "On Log, tap New workout, or Open beside a routine." becomes "On Log, tap New workout, or Use beside a routine." README step 1: "(or **Open** beside a routine)" becomes "(or **Use** beside a routine)".
- "Routines", first paragraph: "Make one on the Routines tab, then tap Open." becomes "Make one on the Routines tab, then tap Use to start a workout from it. To change or archive a routine, tap its name or Edit." README: "then tap **Open** to begin a workout from it." becomes "then tap **Use** to start a workout from it. To change or archive a routine, tap its name or **Edit**."
- "Routines", archive paragraph (from 29c), in both: "open it and tap Archive routine" becomes "tap Edit, then Archive routine", and "open the routine and tap Unarchive routine" becomes "tap the routine's Edit, then Unarchive routine".

## Read first, and only these

- `src/app/screens/RoutinesScreen.tsx`, `src/app/screens/Routines.test.tsx`
- `src/app/screens/LogScreen.tsx`: the routine list when no workout is open (search for `routine-list`)
- `src/app/screens/StartFromRoutine.test.tsx`
- `src/ui/styles/components.css`: the `.routine-list` rules (search for them)
- `src/app/help/helpContent.ts`: the "Log a workout" and `routines` sections, and `README.md`: the "Log a workout" step 1 and the "Routines" section

Open other files only if a check fails, and name them in the pull request.

## Build

1. **`RoutinesScreen.tsx`**: in each row's `.routine-list__meta`, after the exercise count, add ` · ` and `<span class="routine-list__edit">Edit</span>`. The Open button's text becomes **Use**.
2. **`LogScreen.tsx`**: the routine row's **Open** becomes **Use**. Nothing else on the Log screen changes.
3. **`components.css`** (tokens only): `.routine-list__edit { color: var(--color-accent); }`.
4. **Help and README** as in The design.
5. **Tests that look for the "Open" button** (`Routines.test.tsx`, `StartFromRoutine.test.tsx`) look for **Use** instead. Don't change what any test checks; list the changed lines in the pull request.

## Files to touch

`src/app/screens/RoutinesScreen.tsx`, `src/app/screens/Routines.test.tsx`, `src/app/screens/LogScreen.tsx`, `src/app/screens/StartFromRoutine.test.tsx`, `src/ui/styles/components.css`, `src/app/help/helpContent.ts`, `README.md`, your STATUS.md row. No new npm packages.

## Done when

- `Routines.test.tsx`, new tests: an active row reads "1 exercise · Edit", its link goes to `#/routines/<id>`, and its button is named Use; with Show archived on, an archived row reads "Archived · 1 exercise · Edit" and has no Use button.
- `StartFromRoutine.test.tsx`: Use on the Log screen opens the routine's workout, as Open did.
- No button anywhere reads Open for a routine (search the source for the old label).
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. On the Routines tab, each routine reads its name with **N exercises · Edit** under it (Edit in blue), and the button on the right reads **Use**.
2. Tap **Edit** on a routine: its screen opens. Go back and tap the routine's name: the same screen opens.
3. Tap **Use**: a workout opens from that routine, reading Not started.
4. Finish or discard it. On Log, the routines' buttons read **Use**.
5. With an archived routine and Show archived ticked, its row reads **Archived · N exercises · Edit** with no button.
6. Open Help, Routines: it says Use starts a workout, and to tap the name or Edit to change or archive a routine.
7. Check step 1 in dark mode (or light): Edit is easy to read, and the row has no sideways scroll at the narrowest width.

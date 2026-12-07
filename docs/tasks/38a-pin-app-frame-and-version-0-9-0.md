# Fix 38a: Pin the app frame, and version 0.9.0

Follow-up after milestone 9 and the final gate.
Depends on: 38, 33c, 3a, 41 (each must show `done` in STATUS.md).

Found on Joel's iPhone 18 Pro at the gym on 2026-12-07, in the installed home screen app, with screenshots. Not seen on his iPhone SE 2. Styling, one version number and browser tests only: no data, settings or plugin API change.

## The problem

1. **A grey strip under the tab bar.** At rest, the page's grey background shows below the tab bar, about 62 points tall (in the screenshot the tab bar ends about 62 points above the bottom of the screen).
2. **The whole app can be dragged.** A slow swipe up that starts on the tab bar or on the strip below it moves everything, tab bar and header included, and leaves a tall grey area that springs back.
3. **Keep this one:** a swipe up inside the list of cards, at the end of the list, shows the normal iPhone bounce (blank space that springs back) while the tab bar stays put. That is the same as Mail or Settings, it tells you you've reached the end, and it stays.

Joel also asked (2026-12-07) to clean up the code that tries to stop the bounce, keeping only what is still needed.

## The cause

- **An iPhone bug leaves a strip.** On recent iOS versions, a home screen web app on a phone with a Dynamic Island gets a page that is shorter than the screen: WebKit bug 301994 ("REGRESSION (iOS 26.1): Status bar remains visible in fullscreen mode in Home Screen Web apps", still open, with reports on iOS 27) measures `window.innerHeight` 812 against `screen.height` 874 on this screen size, a 62 px gap. That matches Joel's screenshot. Phones without a Dynamic Island, like the SE, don't get the gap. Our frame is `height: 100%` of that shorter page, so it stops 62 points early and the area below is painted with whatever the page's background is (`--color-bg`, grey).
- **The frame isn't pinned.** `html`, `body` and `#app` are `height: 100%` and the page itself is a normal document, so iOS can drag the whole document when a swipe starts outside the scrolling list. `overscroll-behavior: none` on `html` and `body` (task 38) was meant to stop that, but the phone shows it doesn't.
- No other cause found: `index.html` already has `viewport-fit=cover` and the `black-translucent` status bar, the manifest is `standalone`, and sheets (33c) are `position: fixed; inset: 0` in `document.body`, which this change keeps working.

## The design

Usual practice, and Apple's own apps: the tab bar and header never move; only the content between them scrolls, and that content keeps its own bounce.

- **Pin the frame.** `body` becomes `position: fixed; inset: 0; overflow: hidden;` so the page itself has nothing to scroll or drag. `#app` and `.app-shell` stay `height: 100%` of it. `.app-main` stays the only thing that scrolls.
- **Paint the strip to match the tab bar.** Give `html` `background: var(--color-surface)` (the tab bar's colour) and keep `body` on `var(--color-bg)`. The page area stays grey as today, and any strip iOS leaves below the frame reads as part of the tab bar, in light and dark mode. This doesn't depend on the bug: when Apple fixes it, the frame reaches the bottom edge and the strip simply disappears.
- **Keep the safe area.** `.app-nav` keeps `padding-bottom: var(--safe-bottom)` so its icons clear the home indicator on phones without the gap. On the 18 Pro the tab bar will look a little taller than Apple's own (its padding plus the painted strip); that is expected, not a bug.
- **Keep the in-list bounce.** `.app-main` keeps `overflow-y: auto` and `overscroll-behavior-y: contain` (`contain` keeps the list's own bounce but stops a swipe at the end of the list from moving anything outside it).

### Clean-up of the bounce code (Joel's ask)

In `src/ui/styles/base.css`, after the change:

| Today | After | Why |
|---|---|---|
| `html, body, #app { height: 100%; margin: 0; }` | `html, body { margin: 0; }` and `#app { height: 100%; }` | `body` is pinned with `inset: 0`, so `html` and `body` need no height. |
| `html, body { overflow-x: hidden; overscroll-behavior: none; }` with the pull-to-refresh comment | `html { overscroll-behavior: none; background: var(--color-surface); }` with a one-line comment saying why | `body` no longer scrolls, so `overflow-x` and `overscroll-behavior` on it do nothing. `overflow-x: hidden` on `html` does nothing once `body` is `overflow: hidden`. `overscroll-behavior: none` on `html` stays: it is the standard way to tell Safari the page itself must never rubber-band. |
| `body { background: ...; ... }` | the same, plus `position: fixed; inset: 0; overflow: hidden;` | Pins the frame. |
| `.app-shell { ...; height: 100%; ... }` | unchanged | |
| `.app-main { overflow-y: auto; overflow-x: hidden; overscroll-behavior-y: contain; ... }` | unchanged | Still needed: the list scrolls, nothing too wide spills sideways (fix 3b's test measures it), and its bounce stays inside it. |
| `html.sheet-open .app-main { overflow: hidden; }` | unchanged | Still needed: stops the list scrolling behind an open sheet (33c). |

Nothing else in the app tries to stop the bounce (a search of `src` for `overscroll`, `100vh`, `100dvh`, `visualViewport` and `touchmove` found only these rules, `.sheet`'s own `overscroll-behavior: contain`, which stays, and `LogScreen.tsx`'s check of whether a card is in view, which reads `window.innerHeight` and needs no change). Add no JavaScript touch blocking: if the drag still happens on the phone after this, report it and a follow-up will look at it.

### Things to keep working

- **Sheets (33c):** `.overlay` is `position: fixed; inset: 0` inside `body`. A fixed element inside a fixed `body` still covers the screen as long as `body` has no `transform`, `filter` or `contain`; don't add any.
- **Toasts:** `.toast-host` is fixed above the tab bar; it still lands above it.
- **The sticky workout header (33b)** sticks inside `.app-main`; unchanged.
- **The keyboard while typing weight or reps.** With the page pinned, iOS slides the view up so the box you tap stays above the keyboard. Watch for: the box hidden behind the keyboard, the header or tab bar left out of place, or a grey gap left behind after the keyboard closes. These need the iPhone; a browser test can't open the keyboard.
- **Swipe from the left edge to go back (37e)** and swipe-to-delete in History (34a) don't use the page's scrolling; they should behave the same.
- **The iPhone SE** has no strip today and must look the same after.

## Version 0.9.0

Joel (2026-12-07): the app should read 0.9.0 now, while friends and family test it; version 1.0.0 comes after that testing.

- Run `npm version 0.9.0 --no-git-tag-version`. It changes `version` in `package.json` and the lock file together (don't open the lock file) and makes no git tag.
- Settings and Help show `Workout Logger version {appVersion}`, read from `package.json` (`SettingsScreen.tsx`, `HelpScreen.tsx`, `main.tsx`), and `Help.test.tsx` reads the same number, so no code or test changes. The README names no version number. The `1.0.0` in plugin manifests (Backup, Calendar) and test fixtures is each plugin's own version, not the app's: leave it.
- Docs (HISTORY, MANUAL, STATUS's "Milestone tags") were updated by the plan pull request for this fix; don't edit `docs/`.
- `.claude/commands/final-gate.md` and REVIEW.md section 7 need no change: they still tag `v1.0.0` on a pass, which is right for later.

## Read first, and only these

- `src/ui/styles/base.css`
- `src/ui/styles/tokens.css`, the colour and safe-area lines only
- `src/ui/styles/components.css`, the `.overlay`, `.sheet` and `.toast-host` rules only (around lines 75 to 115)
- `e2e/layout.e2e.ts` and `e2e/helpers.ts`
- `package.json`

Open other files only if a check fails, and name them in the pull request.

## Build

1. `base.css`: make the changes in the table above. Keep every other rule as it is.
2. `npm version 0.9.0 --no-git-tag-version`.
3. `e2e/layout.e2e.ts`: add a test "the frame is pinned" at the iPhone size the project already uses, on a page long enough to scroll (for example `startWorkoutWith` from the helpers with the window set short, such as 390 × 500, so the card runs past the tab bar). It checks:
   - `getComputedStyle(document.body).position` is `fixed`;
   - after `window.scrollTo(0, 500)`, `window.scrollY` is still 0;
   - the tab bar's bottom edge equals `window.innerHeight`, within 1 px;
   - setting `.app-main`'s `scrollTop` to 300 moves it (its `scrollTop` is above 0) while `window.scrollY` stays 0;
   - the computed background colour of `html` equals the tab bar's, in light and in dark mode (reuse the light and dark pattern already in the file).
4. Run `npm run check`, `npm run build`, and `npm run e2e` (run `npm run e2e:install` once first). The "no sideways scroll at 320 px" test from 3b must still pass, and still fail on a throwaway too-wide card; show that in the pull request as 3b did, then remove the throwaway change.

## Files to touch

`src/ui/styles/base.css`, `package.json`, `package-lock.json` (only through `npm version`), `e2e/layout.e2e.ts`, your STATUS.md row.

## Done when

- The table's changes are in `base.css` and nothing else in it changed.
- `package.json` reads `0.9.0`; Settings and Help show "Workout Logger version 0.9.0" (the existing Help test passes unchanged).
- The new browser test passes, with the existing browser tests unchanged.
- `npm run check`, `npm run build` and `npm run e2e` pass.

## iPhone check (after it goes live; copy it into the pull request)

A browser test can't copy a finger swipe or the iPhone bug, so the phone is the real check. Use the installed home screen app. If the app doesn't show the change, open it, wait for **Update ready: Reload**, and tap **Reload**.

1. **No grey strip:** on the Log tab, look under the tab bar. On the 18 Pro the area below the icons is all one colour, the tab bar's (white in light mode, dark grey in dark mode). No lighter grey band.
2. **Nothing moves from the tab bar:** put your finger on the tab bar and slowly swipe up, then do it again starting below the tab bar, near the bottom edge. Nothing moves: not the tab bar, not the header, not the cards.
3. **The list still bounces:** start a workout from a routine, scroll to the last exercise, and swipe up inside the cards. The cards bounce and spring back, and the tab bar and the workout header stay put.
4. **Typing:** tap the weight box on the last exercise. The box stays visible above the keyboard while you type. Close the keyboard (tap Log set or tap outside): everything is back in place, with no gap.
5. **Sheets:** tap the "..." in the workout header: the menu covers the screen and Cancel can be reached, as before.
6. **Version:** More, Settings: the bottom reads "Workout Logger version 0.9.0". More, Help: the same at the bottom.
7. Do steps 1 to 3 in light mode and in dark mode, and steps 1 to 3 once on the iPhone SE: it looks and behaves as before.

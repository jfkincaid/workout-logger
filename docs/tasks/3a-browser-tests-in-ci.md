# Fix 3a: Browser tests in CI

Milestone 9: iPhone polish and version 1.0
Depends on: 3, 33c, 36c, 37h, 39a, 40 (each must show `done` in STATUS.md). A follow-up fix, built before task 41 so the milestone 9 review can use it.

Joel asked for it on 2026-12-07. Tests, config and CI only: no app behavior, data, settings or plugin API change.

## Why

Today every test runs in Node with jsdom, which has no real layout. Two bugs reached Joel's iPhone that a real browser would likely have caught: the Calendar and History tabs showing the "more" dots (fixed in 36c), and the Workout menu drawn under the tab bar (fixed in 33c). This task adds a small set of Playwright tests that run the built app in WebKit, Safari's engine, at iPhone size, on every pull request. It also adds the project's Playwright MCP setting, so a review run on Joel's computer can take its own iPhone-size screenshots (REVIEW.md section 3, item 13).

These tests don't replace Joel's iPhone checks. Desktop WebKit is close to iPhone Safari but not the same, and it can't test the installed app, the screen lock, the wake lock or the rest-timer chime.

## Read first, and only these

- `package.json`, `.github/workflows/ci.yml`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `.gitignore`
- To find labels for the tests: `src/app/App.tsx`, `src/app/nav.ts`, `src/app/screens/LogScreen.tsx`, `src/app/components/ExerciseCard.tsx`, `src/app/components/SetEntryRow.tsx`, `src/app/components/ExercisePicker.tsx`, `src/app/components/WorkoutHeader.tsx`, `src/ui/Sheet.tsx`

Read no other app file. Don't read the exercise list; find an exercise by typing in the picker's search.

## Build

### 1. Package and scripts

- Add `@playwright/test` as a dev dependency, the current `1.x` (`^1.65` or newer). It is now on the allowed list (docs/architecture.md section 2). Add nothing else: no `@types/node`, no other browser package.
- Scripts: `"e2e": "playwright test"` and `"e2e:install": "playwright install webkit"`. Add `e2e playwright.config.ts` to the Prettier part of `lint` and to `format`. Keep `check` as it is: the browser tests run in their own CI job, so `npm run check` stays fast.
- `npm run typecheck` must also check `e2e/` and `playwright.config.ts`. Add them to `include` in `tsconfig.json`, or, if the DOM settings there get in the way, add a small `tsconfig.e2e.json` and have `typecheck` run both. Say which in the pull request.

### 2. `playwright.config.ts`

- `testDir: 'e2e'`, `testMatch: '**/*.e2e.ts'`. The `.e2e.ts` ending keeps Vitest from picking them up; also add `'e2e/**'` to Vitest's `exclude` in `vite.config.ts` (spread `configDefaults.exclude` from `vitest/config` first).
- One project: WebKit with Playwright's iPhone device settings, `...devices['iPhone 15']` (use a newer iPhone if the list has one; keep WebKit).
- `webServer`: `npm run preview -- --port 4173 --strictPort`, `url: 'http://localhost:4173/workout-logger/'`, `reuseExistingServer: false`. `use.baseURL` is that same address. The tests run against the built app, so CI runs `npm run build` first.
- Fixed settings, the same locally and in CI, so the config needs no `process`: `forbidOnly: true`, `retries: 0`, `workers: 1`, `fullyParallel: false`, `reporter: [['list'], ['html', { open: 'never' }]]`, `use.trace: 'retain-on-failure'`, `use.screenshot: 'only-on-failure'`.

### 3. The tests (`e2e/*.e2e.ts`)

Six tests, each in a fresh browser context, so each starts with an empty database and the built-in exercises seeded on first open. Made-up data only. Use only the UI: an `e2e` file never imports from `src/`.

1. **App loads clean:** open the app; the Log screen shows; there is a `<link rel="manifest">`; `navigator.serviceWorker.ready` resolves. Collect `console` errors and `pageerror` events from the start, and expect none at the end of this test and of test 2 (this also catches Content Security Policy refusals from task 40). Try one offline reload too (`context.setOffline(true)`, reload, the Log screen still shows). Keep it only if it passes all ten repeats in the stability run below; if not, leave it out and say so in the pull request (Joel's iPhone check covers offline).
2. **Log a workout:** start an empty workout, open the picker, type "bench" and pick the first result, log one warm-up set and one working set with weight, reps and RIR, then Finish and confirm. History's Workouts list shows the workout with that exercise; opening it shows both sets. The Calendar shows today as a day with a workout.
3. **Tab icons:** each nav tab shows an icon, and the Calendar and History icons differ from the More icon and from each other (compare each icon's SVG markup). This is the 36c bug.
4. **A sheet covers the tab bar:** during a workout, open the Workout menu. The sheet's overlay is a direct child of `document.body`, and `document.elementFromPoint` at the middle of the tab bar returns the overlay (or something inside it), not the tab bar. Its Cancel button is clickable and closes the sheet. This is the 33c bug. Desktop WebKit may not show every iPhone layering bug, so this guards the fix rather than proving the phone.
5. **No sideways scroll at 320 px:** set the viewport to 320 × 568 (the smallest iPhone width). With a workout running and one exercise card open, then on History, Calendar, Settings and Library, expect `document.documentElement.scrollWidth` to be no more than `clientWidth`.
6. **Light and dark:** with `page.emulateMedia({ colorScheme: 'light' })` and then `'dark'`, the Log screen shows and the page background color differs between the two.

If a control can't be found by its role and visible name, add an `aria-label` to it in its component. That is the only app change allowed; name each file in the pull request.

### 4. Not flaky

The repo had a flaky test before (36d), so:

- Find elements with `getByRole`, `getByLabel` or `getByText`, never CSS classes or nth positions where a name exists.
- After every action, wait with a web-first assertion (`await expect(locator).toBeVisible()`, `toHaveText`, `toHaveCount`), which retries until it holds (default 5 seconds). Never `page.waitForTimeout`, never fixed sleeps, never a plain `if` on something still loading. Wait for app start by expecting the Log screen, not a load event.
- Don't depend on the clock or the rest timer counting. If a test needs time to pass, use `page.clock`.
- `retries: 0` on purpose: a flaky test fails loudly instead of passing on its second try.
- Before opening the pull request, run `npx playwright test --repeat-each=10` and put the result (60 passed) in the pull request. The whole suite should take under a minute.

### 5. CI

In `.github/workflows/ci.yml` add a second job, `e2e`, named "Browser tests", next to `check`, with `timeout-minutes: 10`: checkout, setup-node (same as `check`), `npm ci`, `npx playwright install --with-deps webkit`, `npm run build`, `npm run e2e`. On failure only, upload `playwright-report/` with `actions/upload-artifact@v4` (`retention-days: 7`). Leave `deploy.yml` alone.

### 6. Odds and ends

- `.gitignore` and ESLint's `ignores`: add `playwright-report`, `test-results`, `blob-report` and `.playwright-mcp`. Screenshots and traces are never committed (CLAUDE.md rule 8).
- ESLint: a block for `e2e/**` that bans imports from `src` (patterns `../src`, `../src/**`, `**/src/**`), with the message "Browser tests drive the UI only; don't import app code."
- `.mcp.json` at the repository root, for reviews on Joel's computer (REVIEW.md section 3, item 13). Joel's computer runs Windows, where Claude Code needs `cmd /c` in front of `npx`:

  ```json
  {
    "mcpServers": {
      "playwright": {
        "command": "cmd",
        "args": ["/c", "npx", "-y", "@playwright/mcp@<version>", "--browser", "webkit", "--device", "iPhone 15", "--isolated", "--headless"]
      }
    }
  }
  ```

  Put the current `@playwright/mcp` version in place of `<version>` (pinned, not `@latest`, so a review never runs code that changed overnight), and the same device name as the config. `@playwright/mcp` is not a project dependency; `npx` fetches it when a review starts. If Joel says he works on a Mac, use `"command": "npx"` and drop `"/c", "npx"` from `args`.
- `CLAUDE.md` rule 7: add "CI also runs the browser tests (`npm run e2e`, WebKit at iPhone size). Run them locally if your task changes a screen (`npm run e2e:install` once first)."

## Files to touch

`package.json`, `package-lock.json`, `playwright.config.ts` (new), `e2e/` (new), `.github/workflows/ci.yml`, `vite.config.ts` (Vitest `exclude` only), `tsconfig.json` (or a new `tsconfig.e2e.json`), `eslint.config.js`, `.gitignore`, `.mcp.json` (new), `CLAUDE.md` (rule 7 only), and any component that needs an `aria-label`.

## Done when

- `npm run check`, `npm run build` and `npm run e2e` pass, and the ten-repeat run passes with nothing retried.
- The pull request's CI shows both "check" and "Browser tests" green.
- A planted break fails a browser test: in a throwaway local change (not committed), make `toNavTab` in `src/app/nav.ts` return the `more` icon for every tab and watch test 3 fail. Say so in the pull request.
- Vitest still runs only the unit tests (same test count as before).

## iPhone check

None: nothing on the phone changes. After it merges, Joel can open the pull request's Checks tab and see "Browser tests" passing.

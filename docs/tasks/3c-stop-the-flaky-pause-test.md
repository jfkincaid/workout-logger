# Fix 3c: Stop the flaky Pause test

Follow-up after fix 18c (a builder's report, Joel, 2026-12-11).
Depends on: nothing. Tests only: no app behavior, data, settings or plugin API change.

Named 3c so it sorts first among the open follow-ups and is built before 18d. It is the same kind of fix as 36d.

## The problem

`src/app/screens/LogScreenPause.test.tsx` (from fix 18b) sometimes fails `npm run check` in CI with `ReferenceError: cancelAnimationFrame is not defined`. It was seen once on the Task 18c pull request (#110) and passed on a re-run. A test that fails at random turns CI red for unrelated work and teaches everyone to ignore red.

## Likely cause

Preact schedules effects after the next frame: it asks for `requestAnimationFrame` and also sets a short real `setTimeout` as a fallback, and whichever fires first calls `cancelAnimationFrame`. This test fakes only `Date`, `setInterval` and `clearInterval`, and calls `vi.advanceTimersByTime` outside `act()`, so the interval ticks re-render the screen outside `act()` and leave that real timeout pending. If it fires after the test file's jsdom has closed, `cancelAnimationFrame` is gone. `src/test/setup.ts` (fix 36d) already unmounts and flushes after every test, but a render started outside `act()` can slip past it. `LogScreenFinish.test.tsx`, `LogScreenDone.test.tsx` and `src/integration/logScreenDexie.test.tsx` fake timers the same way and may share the problem.

Check this before you fix it: show the failure first (run the file, or the whole suite, many times in a row) and say in the pull request what you found.

## What to do

Make the test end with no Preact work still waiting, without changing how the app behaves. For example, wrap the timer advances in `act()`, or have `src/test/setup.ts` wait for Preact's pending effects to finish before the file ends, or both. If the same pattern shows up in the other three files above, fix them the same way. Keep 36d's setup working.

Never skip, delete or weaken a test, and don't add retries.

## Read first, and only these

- This file.
- `src/app/screens/LogScreenPause.test.tsx`
- `src/test/setup.ts` and the `test` block of `vite.config.ts`
- Only if the same pattern is there: `src/app/screens/LogScreenFinish.test.tsx`, `src/app/screens/LogScreenDone.test.tsx`, `src/integration/logScreenDexie.test.tsx`

## Touch only

`src/app/screens/LogScreenPause.test.tsx`, `src/test/setup.ts`, and only if needed the three test files above and the `test` block of `vite.config.ts`, plus your STATUS.md row. No app code, no new npm packages.

## Done when

- 15 full `npx vitest run`s in a row pass with no "Errors" line; paste the count and the last run's summary into the pull request.
- No test is skipped, deleted or weakened, and the number of tests is the same as before.
- `npm run check` and `npm run build` pass, and CI is green.

No iPhone check.

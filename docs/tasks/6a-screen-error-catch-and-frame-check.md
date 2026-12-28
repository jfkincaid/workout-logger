# Fix 6a: A friendly message when a screen breaks, and no running inside a frame

Follow-up from the security review (Joel, 2026-12-28, "Write the plan").

1. A restored backup with a made-up time zone or date can make a screen throw while drawing (fix 24b stops new ones getting in). Today a throw outside a plugin screen leaves a blank page, and the Final gate noted the same for other startup errors. A screen that breaks should show a short message and a way to the Backup screen, with the tab bar still working.
2. Another website can show the app inside a frame and trick taps. The page's Content Security Policy is a `<meta>` tag, which can't forbid framing, and GitHub Pages can't send the header that would. The app should refuse to start inside a frame.

Depends on: nothing. App shell only. No data change, no new npm packages.

## Read first, and only these

- `src/app/App.tsx`
- `src/main.tsx`
- `src/plugin-host/Slot.tsx`: `PluginErrorBoundary` only, as the pattern to copy
- `src/app/App.test.tsx`
- `src/ui/styles/components.css`: search for an existing message style to reuse; add nothing new unless needed

Open other files only if a check fails, and name them in the pull request.

## Build

1. **`src/app/ScreenErrorBoundary.tsx`** (new): a Preact class component like `PluginErrorBoundary`. On an error while drawing it logs `console.error('A screen crashed', error)` and shows:

   > **This screen couldn't open.**
   > Something in your data may be damaged. Go to **More**, then **Backup & export**. If this started after a restore, tap **Undo last restore** there.
   > [Go to More]

   "Go to More" is a link to `#/more`. Use the existing heading and text styles. It takes a `resetKey` prop (a string): when the key changes, the error clears and the children draw again.
2. **`App.tsx`**: wrap `{renderRoute(route, back)}` in `<ScreenErrorBoundary resetKey={path}>`, so moving to another screen (for example tapping More) tries again. The tab bar stays outside it. Don't name any plugin in `src/app` (REVIEW.md section 3, item 4): the text names the screen by its label only.
3. **`src/app/frame.ts`** (new): `export function isFramed(win: Window): boolean` returns `true` when `win.self !== win.top`, and also `true` if reading `win.top` throws.
4. **`main.tsx`**: at the start of `boot()`, if `isFramed(window)`, set the root's text to `This app only runs from its own address: jfkincaid.github.io/workout-logger` and return before opening the database or starting plugins.

## Files to touch

`src/app/ScreenErrorBoundary.tsx` and its test, `src/app/frame.ts` and its test, `src/app/App.tsx`, `src/main.tsx`, your STATUS.md row. No Help change: Help describes normal use, and the message explains itself.

## Done when

- `ScreenErrorBoundary.test.tsx`: a child that throws shows "This screen couldn't open." and a link to `#/more`; changing `resetKey` draws the children again; a child that doesn't throw draws normally.
- `frame.test.ts`: `isFramed` is false for a window whose `top` is itself, true for one whose `top` is another object, true when reading `top` throws.
- `App.test.tsx` passes unchanged.
- No test is skipped or deleted. `npm run check` and `npm run build` pass, and CI (including "Browser tests") is green.

## iPhone check (after it goes live; copy it into the pull request)

1. Open the app from the home screen icon. It starts as usual, and every tab opens.

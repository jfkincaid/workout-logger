# Task 6: App shell and shared UI kit

Milestone 0: Scaffolding, CI and deploy
Depends on: 5 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/architecture.md`: section 3.2, 9
- `docs/ios-and-pwa.md`: section 7
- `src/app/App.tsx`
- `src/main.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Hash router (`#/log`, `#/routines`, `#/routines/:id`, `#/workout/:id`, `#/library`, `#/library/:id`, `#/settings`, `#/more`, `#/p/:pluginId/:screenId/*`), unknown routes go to `#/log`. Bottom nav with core tabs Log (order 0), Routines (10), More (90), with room for plugin tabs between. Placeholder screens. `src/ui`: `Button`, `IconButton`, `NumberField` (with − and + and `inputmode`), `Chip`, `Sheet` (bottom sheet), `ConfirmDialog` (promise-based), `Toast` host, `Stack`, a small inline SVG icon set. `tokens.css` and `base.css` with light and dark themes (`prefers-color-scheme`), 16 px minimum input font, safe-area padding.

## Files to touch

`src/app/router.ts`, `src/app/router.test.ts`, `src/app/nav.ts`, `src/app/App.tsx`, `src/app/screens/*.tsx` (placeholders), `src/ui/**`.

## Done when

Router tests pass (parse, params, fallback); `ConfirmDialog` test resolves true and false.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Three tabs switch, nothing hides under the notch or home bar, dark mode follows the phone.

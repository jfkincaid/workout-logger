# Task 38: Install hint and iOS fit and finish

Milestone 9: iPhone polish and version 1.0
Depends on: 6, 11 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/ios-and-pwa.md`: section 7
- `docs/architecture.md`: section 9
- `src/app/App.tsx`
- `src/platform/platform.ts`
- `src/ui/styles/tokens.css`
- `src/ui/styles/base.css`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Banner in Safari tabs (not standalone) from section 7 with short Add to Home Screen steps and a dismiss; check every screen for 16 px inputs, 44 pt targets, safe areas, no horizontal scroll at 375 px width; prevent pull-to-refresh bounce from hiding the header (`overscroll-behavior`).

## Files to touch

`src/app/components/InstallHint.tsx`, `src/app/App.tsx`, `src/ui/styles/*.css`, small fixes in screens as needed (list them in the pull request).

## Done when



## iPhone check (Joel does this after the change is live; copy it into the pull request)

In a Safari tab the hint shows; in the home screen app it doesn't; no screen scrolls sideways.

# Task 23: UI extension points and Settings screen

Milestone 3: Plugin host and backup
Depends on: 6, 22 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1 UI and Settings blocks, 5.3
- `src/plugin-host/extensionPoints.ts`
- `src/plugin-host/host.ts`
- `src/app/nav.ts`
- `src/app/router.ts`
- `src/app/screens/SettingsScreen.tsx`
- `src/app/screens/LogScreen.tsx`
- `src/app/components/ExerciseCard.tsx`
- `src/app/components/SlotStub.tsx`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Real `Slot` component replacing `SlotStub` (renders registered components in `order`, each inside an error boundary that hides a crashing plugin component); plugin nav tabs merged into the bottom bar (max 5 tabs total; extras listed on More); plugin screens at `#/p/<pluginId>/<screenId>/...`; More screen listing Library, Settings and plugin screens without tabs; Settings screen rendering core settings (rest default, weight step, week start, keep screen on, backup nudge days) and each plugin's registered settings by type; Settings > Plugins listing status with enable/disable toggles (required ones locked) and "Takes effect after reload".

## Files to touch

`src/plugin-host/Slot.tsx`, `src/plugin-host/extensionPoints.ts`, `src/app/nav.ts`, `src/app/screens/MoreScreen.tsx`, `src/app/screens/SettingsScreen.tsx`, `src/app/screens/PluginScreen.tsx`, `src/app/screens/LogScreen.tsx`, `src/app/components/ExerciseCard.tsx`, remove `SlotStub.tsx`, tests.

## Done when

Tests with a dummy plugin show its tab, screen, slot and setting; a crashing slot component doesn't break the Log screen.

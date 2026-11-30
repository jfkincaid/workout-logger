# Task 5: PWA manifest, icons and offline

Milestone 0: Scaffolding, CI and deploy
Depends on: 4 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/ios-and-pwa.md`: section 7
- `vite.config.ts`
- `index.html`
- `src/app/App.tsx`
- `package.json`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`vite-plugin-pwa` per section 7 (manifest, generateSW precache, `registerType: 'prompt'`). Simple barbell icon `public/icon.svg`; generate PNGs with `@vite-pwa/assets-generator` (script `npm run icons`, commit the outputs). Apple meta tags and `apple-touch-icon`. `viewport-fit=cover`. A `useUpdatePrompt` hook and toast stub in `App.tsx` that shows "Update ready: Reload".

## Files to touch

`vite.config.ts`, `index.html`, `public/icon.svg`, `public/*.png`, `pwa-assets.config.ts`, `src/app/App.tsx`, `src/app/hooks/useUpdatePrompt.ts`, `package.json`.

## Done when

`npm run build` emits `manifest.webmanifest` and `sw.js`; Lighthouse-style check in desktop Chrome DevTools shows it installable.

## iPhone check (Joel does this after the change is live; copy it into the pull request)

Open the site in Safari, Share, Add to Home Screen; the icon appears; it opens full screen; turn on airplane mode, close it, reopen: it still loads.

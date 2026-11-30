# PWA, iOS notes and the native app path

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 7. PWA, offline and iOS notes

- Vite `base` is `/workout-logger/` (the repository name). Manifest `start_url` and `scope` are `./`. `display: standalone`. `name: "Workout Logger"`, `short_name: "Workouts"`.
- Icons: 192 and 512 PNG (plus maskable 512), and a 180 px `apple-touch-icon` linked in `index.html`. Add `apple-mobile-web-app-capable` and a status bar style meta tag.
- Service worker: `vite-plugin-pwa` generateSW, precache every built file, `registerType: 'prompt'`. When an update is ready, show a small "Update ready: Reload" toast. Never reload on its own, and never show the toast while a workout is in progress (show it on the start screen instead).
- Offline check: after one visit, the app opens and logs with the phone in airplane mode.
- iOS facts the design depends on:
  - Data in a Safari tab and data in the home screen app are separate on iOS. When the app is opened in a Safari tab (`display-mode` is not standalone), show a banner: "Add to Home Screen and use it from there. Data here is kept separately." (task 38)
  - Deleting the home screen icon deletes the app's data. iOS can also clear storage under pressure. Backups are the safety net; the nudge and `navigator.storage.persist()` reduce the risk but don't remove it.
  - An iOS home screen web app cannot reliably alert you when the rest timer ends while the phone is locked or you are in another app. There are no scheduled local notifications on the web; web push needs a server, which this app doesn't have. The timer is timestamp based, so the time is right when you come back, and it chimes only while the app is on screen. The native wrap fixes this (section 8).
  - `navigator.vibrate` does nothing on iOS. Haptics wait for the native wrap.
  - Inputs need a font size of at least 16 px, or Safari zooms in on tap. Use `inputmode="decimal"` for weight and `inputmode="numeric"` for reps.
  - Respect the notch and home bar with `env(safe-area-inset-*)` and `viewport-fit=cover`.
  - Screen Wake Lock (keep screen on) is offered as a setting and must fail quietly where unsupported.
- If the owner ever publishes a GitHub Pages user site at the root of the same domain, its service worker must not claim `/workout-logger/`. Note this in the README.

## 8. Path to a native iPhone app (Capacitor)

Later, the same web build can be wrapped with Capacitor into an iPhone app. What changes:

| Layer | Web today | Native later |
|---|---|---|
| Storage | Dexie on IndexedDB | Keep Dexie (works inside the app's web view) or a SQLite repository that passes the same repository tests |
| Rest alert | Chime while visible | `@capacitor/local-notifications` scheduled at `endsAt`, works when locked |
| Haptics | No-op | `@capacitor/haptics` |
| Export | Share sheet or download | `@capacitor/filesystem` plus `@capacitor/share` |
| Keep awake | Wake Lock API | A keep-awake plugin |

Only `src/platform/` and `src/storage/` gain new implementations. `src/main.tsx` picks them at boot. Core, app screens and plugins don't change.

Moving data from the web app to the native app is a JSON backup from one and a restore in the other, because their storage is separate. This is one more reason the round trip must be exact.

Putting an app on your own iPhone through Apple needs an Apple Developer Program membership (paid yearly) and a Mac with Xcode. That decision waits until version 1 is in use.

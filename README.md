# Workout Logger

An iPhone lifting logger built as an offline Progressive Web App (Preact, TypeScript, Vite). Data stays on the device. See [PLAN.md](PLAN.md) for the overview and a map of the docs.

Live app: https://jfkincaid.github.io/workout-logger/

Note: if a GitHub Pages user site is ever published at the root of the same domain, its service worker must not claim `/workout-logger/`.

## Privacy

- Your workouts stay on your phone. They are stored in the browser's own database on the device, and the app never sends them anywhere.
- There is no tracking, no analytics, no accounts and no third-party code. The app makes no network requests of its own, and a Content Security Policy in `index.html` makes the browser enforce this.
- Backups are files you create and keep yourself (Settings, Backup & export). Nothing is uploaded; where the file goes is up to you.

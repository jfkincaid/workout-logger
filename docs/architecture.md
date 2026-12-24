# Architecture, stack and code conventions

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 2. Tech stack

| Part | Choice | Why |
|---|---|---|
| UI | Preact 11 with hooks, TypeScript | Small, fast, React-style code that is easy to write and review |
| Language | TypeScript 6.0, `strict: true`, pinned `~6.0` | Types catch mistakes between core and plugins. Held at 6.0 because `typescript-eslint` does not support TypeScript 7 yet (docs/HISTORY.md, 2026-11-30) |
| Build | Vite with `@preact/preset-vite` | Simple config, fast dev server |
| PWA | `vite-plugin-pwa` (generateSW mode) | Manifest and offline service worker |
| Storage | IndexedDB through Dexie 4 | Reliable wrapper; used only inside `src/storage/` |
| Validation | `zod` | Checks backup files before restore |
| Tests | Vitest, `fake-indexeddb`, `@testing-library/preact`, `jsdom` | Unit and component tests in Node |
| Browser tests | `@playwright/test`, WebKit only | A few tests of the built app in Safari's engine at iPhone size, run in CI (fix 3a). `@playwright/mcp` is not a dependency: `.mcp.json` runs a pinned version through `npx` for review screenshots |
| Lint/format | ESLint with `typescript-eslint`, Prettier | Enforces import boundaries (section 3.3) |
| Icons | `@vite-pwa/assets-generator` | Makes PWA and Apple icons from one SVG |
| Hosting | GitHub Pages via GitHub Actions | Free, deploys on push to `main` |

Allowed runtime dependencies: `preact`, `dexie`, `zod`. Allowed dev dependencies: the rest of the table. Use the current stable major of each when task 1 runs, commit `package-lock.json`, and do not upgrade a major version inside a feature task. `workbox-window` is also allowed as a dev dependency: `vite-plugin-pwa` needs it for the update prompt. TypeScript stays on `~6.0` until a milestone review checks that `typescript-eslint` and Vitest support TypeScript 7.

Target: Safari on iOS 17 or later, installed to the home screen. It should also work in desktop Chrome and Safari for development.

Routing is a tiny hash router written in the core (`#/log`, `#/workout/<id>`). Hash routes avoid GitHub Pages 404s on reload and need no server config.

State: no state library. Screens read through services with a small `useQuery` hook that re-runs when named events fire (task 14).

## 3. Architecture

### 3.1 Layers

```
 UI shell (src/app)  ─── core screens: Log, Routines, Library, Settings, More, Workout detail
        │
        ▼
 Core services (src/core/services) ── business rules: workouts, routines, exercises, settings, backup
        │                 ▲
        │                 │ typed events (src/core/events)
        ▼                 │
 Repository interface (src/storage/repository.ts)
        │
        ▼
 Dexie implementation (src/storage/dexie)   ← the only code that imports dexie

 Platform service (src/platform) ── timers, sound, haptics, share/download, wake lock, storage persist

 Plugin host (src/plugin-host) ── loads src/plugins/registry.ts, builds a PluginContext per plugin
        │
        ▼
 Plugins (src/plugins/*) ── see only src/plugin-api (types + context) and src/ui (shared components)
```

### 3.2 Folder layout

```
workout-logger/
  .github/workflows/
    ci.yml                 # checks on every pull request and push
    deploy.yml             # build and publish to GitHub Pages on push to main
  public/
    icon.svg               # source for generated icons
  src/
    main.tsx               # boot: open storage, seed, start plugin host, render App
    app/
      App.tsx              # shell: router outlet, bottom nav, toasts, update prompt
      router.ts            # hash router
      nav.ts               # nav tab list (core + plugin tabs)
      screens/
        LogScreen.tsx              # start screen and active workout
        WorkoutDetailScreen.tsx    # view and edit any workout
        RoutinesScreen.tsx
        RoutineEditScreen.tsx
        LibraryScreen.tsx
        ExerciseEditScreen.tsx
        SettingsScreen.tsx
        MoreScreen.tsx
        PluginScreen.tsx           # renders a plugin's registered screen
      components/                  # screen-specific pieces (ExerciseCard, SetRow, ExercisePicker...)
      hooks/
        useQuery.ts
    core/
      model/
        types.ts           # data model (section 4)
        schema.ts          # DATA_SCHEMA_VERSION and table names
        ids.ts             # newId()
        time.ts            # nowIso(), localDateOf(), formatters
        units.ts           # lb/kg conversion and display
      events/
        eventBus.ts        # typed core event bus
        types.ts           # CoreEvents map (section 5.4)
      services/
        exerciseService.ts
        workoutService.ts
        routineService.ts
        settingsService.ts
        historyService.ts  # implements the plugin HistoryQuery
      backup/
        format.ts          # BackupFile type and zod schema
        snapshot.ts        # build a snapshot from the repository
        migrate.ts         # backup migrations by schema version
        restore.ts         # validate, migrate, replace all, undo copy
      data/
        exercises.json     # built-in exercise library (section 4.4)
        seed.ts            # idempotent seeding of built-in exercises
    storage/
      repository.ts        # Repository interface (section 6.1)
      dexie/
        db.ts              # Dexie database, name "workout-logger", versions
        dexieRepository.ts
    platform/
      platform.ts          # Platform interface
      web/
        webPlatform.ts     # browser implementation
    plugin-api/
      index.ts             # public plugin types and PLUGIN_API_VERSION (section 5)
      CHANGELOG.md         # every change to the plugin API
    plugin-host/
      host.ts              # load, version check, migrate, activate, isolate errors
      context.ts           # builds PluginContext for one plugin
      extensionPoints.ts   # registered screens, tabs, slots, export formats, settings
      Slot.tsx             # <Slot name="..."/> renders plugin components in core screens
    plugins/
      registry.ts          # static list of compiled-in plugins
      backup/              # JSON and CSV export, restore, backup nudge
      rest-timer/
      history/
      calendar/
      data/                # Data screen: weekly hard sets, lifts (fixes 35a, 35b)
    ui/                    # shared presentational components (Button, NumberField, Chip, Sheet, ConfirmDialog, Toast, Stack)
      styles/
        tokens.css         # colors, spacing, font sizes, safe-area helpers
        base.css
  index.html
  vite.config.ts
  tsconfig.json
  eslint.config.js
  .prettierrc
  .gitignore
  package.json
  package-lock.json
  README.md
  LICENSE
  CLAUDE.md              # rules every Claude session reads first (kept short)
  PLAN.md                # overview and map of the docs
  REVIEW.md              # what milestone reviews and the final gate check
  STATUS.md              # task status table and review log
  docs/                  # architecture, data model, plugin API, tasks/, MANUAL.md, HISTORY.md
  .claude/
    settings.json        # blocks reads of bulky files to save cost
    commands/            # /next-task, /review-milestone, /final-gate
```

Tests sit next to the code they test as `*.test.ts` or `*.test.tsx`. Made-up test data lives in `__fixtures__/` folders.

### 3.3 Import boundaries (enforced by ESLint `no-restricted-imports`)

| Code in | May import | Must not import |
|---|---|---|
| `src/plugins/<id>/` | `src/plugin-api`, `src/ui`, its own folder, `preact` | anything else in `src/` (core, storage, app, plugin-host, other plugins), `dexie` |
| `src/core/` | `src/core`, `src/storage/repository.ts` (types), `src/platform/platform.ts` (types), `zod` | `src/app`, `src/plugins`, `src/plugin-host`, `dexie`, `preact` |
| `src/storage/dexie/` | `dexie`, `src/core/model`, `src/storage/repository.ts` | everything else |
| `src/plugin-host/` | `src/plugin-api`, `src/core`, `src/platform`, `src/ui`, `preact` | `src/plugins/*` except through `src/plugins/registry.ts` |
| `src/app/` | `src/core`, `src/plugin-host`, `src/platform`, `src/ui`, `preact` | `src/plugins/*`, `dexie` |
| `src/ui/` | `preact` | everything in `src/` |
| `src/integration/` | anything (tests only: `*.test.ts` that need the core and the Dexie repository together) | no app code; lint has no rule here, so reviewers check it holds only tests |

Only `src/main.tsx` wires concrete implementations together (Dexie repository, web platform, plugin host).

### 3.4 Built-in features: core or plugin

- Core: exercises (library data, picker, custom exercises, archive), routines, workouts and sets, logging screen, workout detail and editing, settings screen, backup snapshot and restore logic. These write core records, and logging depends on them.
- Plugins (built-in, same hooks as later add-ons): rest timer, history, calendar, data (fixes 35a, 35b), backup screens (JSON export and restore, CSV export, backup nudge).
- The core never depends on a plugin being present. With every plugin disabled, the app still logs workouts.

## 9. Conventions for all code

1. TypeScript `strict`. No `any` (use `unknown` and narrow). No `// @ts-ignore` without a comment saying why.
2. Services and the plugin host are plain TypeScript and fully unit tested. Components get tests where they hold logic.
3. Use `platform.now()` or an injected clock in services and plugins so tests can control time. Use Vitest fake timers for timer code.
4. Every user-facing destructive action (discard workout, delete set with confirm, delete workout, remove exercise with sets, restore, undo restore, archive) goes through a confirm dialog that names what will be lost.
5. Tap targets at least 44 by 44 points. One-handed layout: main actions near the bottom.
6. Test fixtures: made-up names and numbers only. No real workout data, no personal details. `.gitignore` ignores `*.csv` and `*backup*.json` outside `src/**/__fixtures__/`.
7. No network calls in app code. `index.html` carries a Content Security Policy meta tag (task 40).
8. Keep strings in plain English in the components for now (no i18n library).
9. Accessibility basics: buttons are `<button>`, inputs have labels, color is not the only signal (warm-up sets show a "W").

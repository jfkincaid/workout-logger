# Plugin API

Section numbers are shared across the docs: 2, 3 and 9 are in architecture.md; 4 in data-model.md; 5 in plugin-api.md; 6 in storage-and-backup.md; 7 and 8 in ios-and-pwa.md; 10 in logging-screen.md. Task numbers refer to docs/tasks/.

## 5. Plugin API (`src/plugin-api/index.ts`)

### 5.1 Types

```ts
import type { ComponentType } from 'preact';
import type {
  Id, IsoDateTime, LocalDate, Exercise, Workout, WorkoutExercise, WorkoutSet, SetKind, WeightUnit,
} from '../core/model/types'; // re-exported as types only

export const PLUGIN_API_VERSION = 1;

export type Disposer = () => void;

export interface PluginManifest {
  id: string;            // kebab-case, unique, never reused, e.g. "rest-timer"
  name: string;          // shown in Settings > Plugins
  version: string;       // the plugin's own semver
  apiVersion: number;    // PLUGIN_API_VERSION it was written for
  description?: string;
  dataVersion?: number;  // version of this plugin's stored data; default 0
  required?: boolean;    // true = user cannot disable it (backup only)
  capabilities?: Capability[]; // privileged features; granted only to plugins listed as builtIn in the registry
}

export type Capability = 'backup' | 'deleteWorkout';

export interface Plugin {
  manifest: PluginManifest;
  /** Called by the host before activate when stored dataVersion < manifest.dataVersion. Runs once per step. */
  migrateData?(fromVersion: number, toVersion: number, store: PluginStore): Promise<void>;
  /** Register everything here. Return or register disposers for cleanup. */
  activate(ctx: PluginContext): void | Promise<void>;
  deactivate?(): void;
}

export interface PluginContext {
  readonly apiVersion: number;
  readonly pluginId: string;
  readonly ui: UiApi;
  readonly events: EventsApi;
  readonly history: HistoryQuery;
  readonly exports: ExportsApi;
  readonly settings: SettingsApi;
  readonly storage: PluginStore;
  readonly platform: PluginPlatform;
  readonly log: { info(msg: string, data?: unknown): void; warn(msg: string, data?: unknown): void; error(msg: string, data?: unknown): void };
  /** Present only when the plugin declared and was granted the 'backup' capability. */
  readonly backup?: BackupApi;
  /** Present only when the plugin declared and was granted the 'deleteWorkout' capability. */
  readonly workouts?: WorkoutsApi;
}

/** Granted with the 'deleteWorkout' capability (fix 34a). The core confirms and deletes; the plugin only asks. */
export interface WorkoutsApi {
  /** Shows the core's "Delete this workout?" confirmation; on yes deletes it (emits workout.deleted) and resolves true. False on Cancel or failure. */
  requestDelete(workoutId: Id): Promise<boolean>;
}

// ---------- UI ----------
export interface ScreenProps { params: Record<string, string>; ctx: PluginContext; }

export interface ScreenDef {
  id: string;                         // unique within the plugin
  title: string;
  component: ComponentType<ScreenProps>;
  /** Extra path segments after #/p/<pluginId>/<screenId>, e.g. ":exerciseId". */
  pathParams?: string[];
}

export interface NavTabDef {
  id: string;
  label: string;                      // short, e.g. "History"
  icon: string;                       // name from src/ui icon set
  screenId: string;                   // a screen this plugin registered
  order: number;                      // lower = further left; core tabs use 0, 10, 90
}

export type SlotName =
  | 'home.banner'            // top of the Log start screen (backup nudge)
  | 'workout.header'         // sticky area at the top of the active workout (rest timer)
  | 'workoutExercise.footer' // under each exercise card in the active workout
  | 'workoutDetail.summary'  // top of a finished workout's detail screen, under Edit (task 37g)
  | 'workoutDetail.footer'   // bottom of the workout detail screen
  | 'settings.section';      // a section on the Settings screen

export interface SlotProps {
  ctx: PluginContext;
  workoutId?: Id;
  workoutExerciseId?: Id;
  exerciseId?: Id;
}

export interface UiApi {
  registerScreen(def: ScreenDef): Disposer;
  registerNavTab(def: NavTabDef): Disposer;   // max 4 tabs show in the bar; the rest go to More
  registerSlot(slot: SlotName, component: ComponentType<SlotProps>, opts?: { order?: number }): Disposer;
  /** Builds a hash link to one of this plugin's screens, or a core route. */
  linkTo(target: { screenId: string; params?: Record<string, string> } | { core: 'workout'; workoutId: Id }): string;
  toast(message: string, opts?: { durationMs?: number }): void;
  confirm(opts: { title: string; message: string; confirmLabel: string; danger?: boolean }): Promise<boolean>;
}

// ---------- Events ----------
export interface CoreEvents {
  'workout.started':           { workoutId: Id; routineId: Id | null; at: IsoDateTime };
  'workout.finished':          { workoutId: Id; at: IsoDateTime };
  'workout.discarded':         { workoutId: Id };
  'workout.edited':            { workoutId: Id };          // any change to a finished workout
  'workout.deleted':           { workoutId: Id };
  'workoutExercise.added':     { workoutId: Id; workoutExercise: Readonly<WorkoutExercise> };
  'workoutExercise.removed':   { workoutId: Id; workoutExerciseId: Id };
  'workoutExercise.swapped':   { workoutId: Id; workoutExerciseId: Id; fromExerciseId: Id; toExerciseId: Id };
  'set.logged':                { set: Readonly<WorkoutSet>; restSeconds: number }; // restSeconds = effective rest for that exercise
  'set.edited':                { before: Readonly<WorkoutSet>; after: Readonly<WorkoutSet> };
  'set.deleted':               { set: Readonly<WorkoutSet> };
  'exercise.changed':          { exerciseId: Id };          // created, edited, archived, unarchived
  'routine.changed':           { routineId: Id };
  'data.restored':             { at: IsoDateTime };         // everything was replaced; reload any cached state
  'app.visible':               { at: IsoDateTime };
  'app.hidden':                { at: IsoDateTime };
}
export type CoreEventName = keyof CoreEvents;

export interface EventsApi {
  on<E extends CoreEventName>(name: E, handler: (payload: CoreEvents[E]) => void | Promise<void>): Disposer;
}

// ---------- History (read only) ----------
export interface WorkoutSummary {
  workout: Readonly<Workout>;
  exerciseCount: number;
  workingSetCount: number;
  warmupSetCount: number;
  durationSeconds: number | null;     // null while in progress
}

export interface WorkoutDetail {
  workout: Readonly<Workout>;
  exercises: ReadonlyArray<{
    workoutExercise: Readonly<WorkoutExercise>;
    exercise: Readonly<Exercise>;     // archived exercises are still returned
    sets: ReadonlyArray<Readonly<WorkoutSet>>; // sorted by order
  }>;
}

export interface SetWithContext {
  set: Readonly<WorkoutSet>;
  workout: Readonly<Workout>;
}

export interface ExercisePerformance {
  workoutId: Id;
  localDate: LocalDate;
  sets: ReadonlyArray<Readonly<WorkoutSet>>; // all sets of that exercise in that workout, by order
}

export interface DaySummary { localDate: LocalDate; workoutIds: Id[]; workingSetCount: number; }

export interface HistoryQuery {
  listWorkouts(opts?: { from?: LocalDate; to?: LocalDate; includeInProgress?: boolean; limit?: number; offset?: number; order?: 'newest' | 'oldest' }): Promise<WorkoutSummary[]>;
  getWorkout(workoutId: Id): Promise<WorkoutDetail | null>;
  setsForExercise(exerciseId: Id, opts?: { from?: LocalDate; to?: LocalDate; kind?: SetKind | 'all'; limit?: number }): Promise<SetWithContext[]>;
  lastPerformance(exerciseId: Id, opts?: { beforeWorkoutId?: Id }): Promise<ExercisePerformance | null>;
  workoutDays(from: LocalDate, to: LocalDate): Promise<DaySummary[]>;
  listExercises(opts?: { includeArchived?: boolean }): Promise<ReadonlyArray<Readonly<Exercise>>>;
  getExercise(exerciseId: Id): Promise<Readonly<Exercise> | null>;
  /** Converts for display; never changes stored data. */
  convertWeight(value: number, from: WeightUnit, to: WeightUnit): number;
}

// ---------- Export formats ----------
export interface ExportFormatDef {
  id: string;                          // unique within the plugin, e.g. "sets-csv"
  label: string;                       // e.g. "Sets (CSV)"
  fileExtension: string;               // "csv"
  mimeType: string;                    // "text/csv"
  build(args: { history: HistoryQuery; from?: LocalDate; to?: LocalDate }): Promise<Blob>;
}
export interface ExportsApi { registerFormat(def: ExportFormatDef): Disposer; }

// ---------- Settings ----------
export type SettingDef =
  | { key: string; label: string; type: 'boolean'; default: boolean; help?: string }
  | { key: string; label: string; type: 'number'; default: number; min?: number; max?: number; step?: number; unit?: string; help?: string }
  | { key: string; label: string; type: 'select'; default: string; options: { value: string; label: string }[]; help?: string }
  | { key: string; label: string; type: 'text'; default: string; maxLength?: number; help?: string };

export interface SettingsApi {
  /** Keys are local to the plugin; stored as "plugin.<id>.<key>". Rendered on the Settings screen. */
  register(defs: SettingDef[]): Disposer;
  get<T = unknown>(key: string): Promise<T>;
  set(key: string, value: unknown): Promise<void>;
  onChange(key: string, handler: (value: unknown) => void): Disposer;
  /** Read-only view of core settings a plugin may need. */
  core(): Promise<{ weightUnit: WeightUnit; defaultRestSeconds: number; weekStartsOn: 0 | 1 }>;
}

// ---------- Plugin storage ----------
export interface PluginStore {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;   // value must be structured-cloneable JSON (no Dates, Maps, functions)
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

// ---------- Platform ----------
export interface PluginPlatform {
  now(): number;                                    // ms since epoch; use this, not Date.now(), so tests can fake it
  playChime(): Promise<void>;                       // plays only while the app is visible
  haptic(kind: 'light' | 'success'): void;          // no-op on the web today
  isVisible(): boolean;
  shareOrDownload(file: { name: string; blob: Blob }): Promise<'shared' | 'downloaded' | 'cancelled'>;
}

// ---------- Backup (privileged) ----------
export interface RestorePreview {
  schemaVersion: number;
  exportedAt: IsoDateTime;
  counts: { exercises: number; routines: number; workouts: number; sets: number };
  currentCounts: { exercises: number; routines: number; workouts: number; sets: number };
  hasInProgressWorkout: boolean;     // current data has an unfinished workout that will be lost
}
export interface BackupApi {
  createBackupBlob(): Promise<{ name: string; blob: Blob }>;   // also sets core.lastBackupAt
  previewRestore(file: File): Promise<RestorePreview>;          // throws RestoreError with a plain message
  restore(file: File): Promise<void>;                           // replaces everything; emits data.restored
  canUndoRestore(): Promise<boolean>;
  undoRestore(): Promise<void>;
}
```

### 5.2 Registry (`src/plugins/registry.ts`)

```ts
import type { Plugin } from '../plugin-api';
import backup from './backup';
import restTimer from './rest-timer';
import history from './history';
import calendar from './calendar';

export interface RegistryEntry { plugin: Plugin; builtIn: boolean; }

export const registry: RegistryEntry[] = [
  { plugin: backup, builtIn: true },
  { plugin: restTimer, builtIn: true },
  { plugin: history, builtIn: true },
  { plugin: calendar, builtIn: true },
];
```

Adding a plugin later means adding a folder under `src/plugins/` and one line here. No core file changes.

### 5.3 Lifecycle

At boot, after storage opens and built-in exercises are seeded, the host does this for each registry entry in order:

1. Validate the manifest (id format, unique id). An invalid manifest is skipped and listed as "broken" in Settings > Plugins.
2. Skip it if its id is in `core.disabledPlugins` and it is not `required`.
3. Version check: if `manifest.apiVersion !== PLUGIN_API_VERSION`, skip it and show "needs update" in Settings > Plugins.
4. Capabilities: grant each requested capability only if `builtIn` is true. A non-built-in plugin asking for one is skipped and listed as "not allowed".
5. Data migration: read `pluginMeta.dataVersion` (0 if none). If lower than `manifest.dataVersion`, call `migrateData(v, v + 1, store)` for each step, then save the new version. If a step throws, stop, skip the plugin for this session, and keep its data unchanged.
6. Call `activate(ctx)` inside try/catch. If it throws or rejects, call every disposer it registered, skip it for this session, and show a toast "<name> failed to start". Core keeps working.
7. Event handlers run after the core write has committed. The host catches and logs any handler error; it never reaches the core or other plugins. Core does not wait for async handlers.

Disabling a plugin in Settings takes effect after the app reloads (the screen says so). Its stored data is kept and still included in backups.

### 5.4 Versioning rules

- `PLUGIN_API_VERSION` is one integer. It goes up only for a breaking change (removing or renaming anything, changing a type in an incompatible way, changing event timing).
- Adding a new optional method, event, slot or field is not breaking. It does not change the number.
- Every change, breaking or not, gets a dated line in `src/plugin-api/CHANGELOG.md`.
- A task that makes a breaking change must update every built-in plugin in the same pull request.
- Plugin ids are never reused, even after a plugin is removed, because its data and settings keys stay in backups.

### 5.5 What plugins cannot do

- Write core records (exercises, routines, workouts, sets). They read through `history` only. One exception: a built-in plugin granted `'deleteWorkout'` may *ask* the core to delete a finished workout with `ctx.workouts.requestDelete`; the core shows its own confirmation and does the delete.
- Import core, storage, app, host or other plugin code (lint enforces it).
- Emit core events.
- Make network requests. Lint bans `fetch`, `XMLHttpRequest`, `WebSocket` and `EventSource` in `src/plugins/`.
- Read or write another plugin's storage or settings.

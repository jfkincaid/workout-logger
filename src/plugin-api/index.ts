import type { ComponentType } from 'preact';
import type {
  Id,
  IsoDateTime,
  LocalDate,
  Exercise,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  SetKind,
  WeightUnit,
  CardioPiece,
} from '../core/model/types';
import type { CoreEvents, CoreEventName, Disposer } from '../core/events/types';

export type {
  Id,
  IsoDateTime,
  LocalDate,
  Exercise,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  SetKind,
  WeightUnit,
  Muscle,
  CardioPiece,
  ExerciseType,
  CardioSetting,
  CardioStyle,
  DistanceUnit,
} from '../core/model/types';
export type { CoreEvents, CoreEventName, Disposer } from '../core/events/types';

export const PLUGIN_API_VERSION = 1;

export interface PluginManifest {
  id: string; // kebab-case, unique, never reused, e.g. "rest-timer"
  name: string; // shown in Settings > Plugins
  version: string; // the plugin's own semver
  apiVersion: number; // PLUGIN_API_VERSION it was written for
  description?: string;
  dataVersion?: number; // version of this plugin's stored data; default 0
  required?: boolean; // true = user cannot disable it (backup only)
  capabilities?: Capability[]; // privileged features; granted only to plugins listed as builtIn in the registry
}

export type Capability = 'backup' | 'deleteWorkout';

export interface WorkoutsApi {
  /**
   * Asks the core to delete a finished workout. The core shows its own "Delete this workout?"
   * confirmation; on yes it deletes the workout with its exercises and sets (emitting
   * `workout.deleted`) and resolves true. Resolves false on Cancel or if the delete fails.
   */
  requestDelete(workoutId: Id): Promise<boolean>;
}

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
  readonly log: {
    info(msg: string, data?: unknown): void;
    warn(msg: string, data?: unknown): void;
    error(msg: string, data?: unknown): void;
  };
  /** Present only when the plugin declared and was granted the 'backup' capability. */
  readonly backup?: BackupApi;
  /** Present only when the plugin declared and was granted the 'deleteWorkout' capability. */
  readonly workouts?: WorkoutsApi;
}

// ---------- UI ----------
export interface ScreenProps {
  params: Record<string, string>;
  ctx: PluginContext;
}

export interface ScreenDef {
  id: string; // unique within the plugin
  title: string;
  component: ComponentType<ScreenProps>;
  /** Extra path segments after #/p/<pluginId>/<screenId>, e.g. ":exerciseId". */
  pathParams?: string[];
}

export interface NavTabDef {
  id: string;
  label: string; // short, e.g. "History"
  icon: string; // name from src/ui icon set
  screenId: string; // a screen this plugin registered
  order: number; // lower = further left; core tabs use 0, 10, 90
}

export type SlotName =
  | 'home.banner' // top of the Log start screen (backup nudge)
  | 'workout.header' // sticky area at the top of the active workout (rest timer)
  | 'workoutExercise.footer' // under each exercise card in the active workout
  | 'workoutDetail.summary' // top of a finished workout's detail screen, under Edit (task 37g)
  | 'workoutDetail.footer' // bottom of the workout detail screen
  | 'settings.section'; // a section on the Settings screen

export interface SlotProps {
  ctx: PluginContext;
  workoutId?: Id;
  workoutExerciseId?: Id;
  exerciseId?: Id;
}

export interface UiApi {
  registerScreen(def: ScreenDef): Disposer;
  registerNavTab(def: NavTabDef): Disposer; // max 4 tabs show in the bar; the rest go to More
  registerSlot(
    slot: SlotName,
    component: ComponentType<SlotProps>,
    opts?: { order?: number },
  ): Disposer;
  /** Builds a hash link to one of this plugin's screens, or a core route. */
  linkTo(
    target:
      { screenId: string; params?: Record<string, string> } | { core: 'workout'; workoutId: Id },
  ): string;
  toast(message: string, opts?: { durationMs?: number }): void;
  confirm(opts: {
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
  }): Promise<boolean>;
}

// ---------- Events ----------
export interface EventsApi {
  on<E extends CoreEventName>(
    name: E,
    handler: (payload: CoreEvents[E]) => void | Promise<void>,
  ): Disposer;
}

// ---------- History (read only) ----------
export interface WorkoutSummary {
  workout: Readonly<Workout>;
  exerciseCount: number;
  workingSetCount: number;
  warmupSetCount: number;
  cardioSeconds: number; // total time of every cardio piece; 0 when none
  durationSeconds: number | null; // null while in progress
}

export interface WorkoutDetail {
  workout: Readonly<Workout>;
  exercises: ReadonlyArray<{
    workoutExercise: Readonly<WorkoutExercise>;
    exercise: Readonly<Exercise>; // archived exercises are still returned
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
  pieces: ReadonlyArray<Readonly<CardioPiece>>; // cardio pieces by order; [] for strength
}

export interface PieceWithContext {
  piece: Readonly<CardioPiece>;
  workoutExerciseId: Id;
  workout: Readonly<Workout>;
}

export interface DaySummary {
  localDate: LocalDate;
  workoutIds: Id[];
  workingSetCount: number;
}

export interface HistoryQuery {
  listWorkouts(opts?: {
    from?: LocalDate;
    to?: LocalDate;
    includeInProgress?: boolean;
    limit?: number;
    offset?: number;
    order?: 'newest' | 'oldest';
  }): Promise<WorkoutSummary[]>;
  getWorkout(workoutId: Id): Promise<WorkoutDetail | null>;
  setsForExercise(
    exerciseId: Id,
    opts?: { from?: LocalDate; to?: LocalDate; kind?: SetKind | 'all'; limit?: number },
  ): Promise<SetWithContext[]>;
  lastPerformance(
    exerciseId: Id,
    opts?: { beforeWorkoutId?: Id },
  ): Promise<ExercisePerformance | null>;
  /** Cardio pieces from finished workouts, newest first. */
  piecesForExercise(
    exerciseId: Id,
    opts?: { from?: LocalDate; to?: LocalDate; limit?: number },
  ): Promise<PieceWithContext[]>;
  workoutDays(from: LocalDate, to: LocalDate): Promise<DaySummary[]>;
  listExercises(opts?: { includeArchived?: boolean }): Promise<ReadonlyArray<Readonly<Exercise>>>;
  getExercise(exerciseId: Id): Promise<Readonly<Exercise> | null>;
  /** Converts for display; never changes stored data. */
  convertWeight(value: number, from: WeightUnit, to: WeightUnit): number;
}

// ---------- Export formats ----------
export interface ExportFormatDef {
  id: string; // unique within the plugin, e.g. "sets-csv"
  label: string; // e.g. "Sets (CSV)"
  fileExtension: string; // "csv"
  mimeType: string; // "text/csv"
  build(args: { history: HistoryQuery; from?: LocalDate; to?: LocalDate }): Promise<Blob>;
}
export interface ExportsApi {
  registerFormat(def: ExportFormatDef): Disposer;
}

// ---------- Settings ----------
export type SettingDef =
  | { key: string; label: string; type: 'boolean'; default: boolean; help?: string }
  | {
      key: string;
      label: string;
      type: 'number';
      default: number;
      min?: number;
      max?: number;
      step?: number;
      unit?: string;
      help?: string;
    }
  | {
      key: string;
      label: string;
      type: 'select';
      default: string;
      options: { value: string; label: string }[];
      help?: string;
    }
  | {
      key: string;
      label: string;
      type: 'text';
      default: string;
      maxLength?: number;
      help?: string;
    };

export interface SettingsApi {
  /** Keys are local to the plugin; stored as "plugin.<id>.<key>". Rendered on the Settings screen. */
  register(defs: SettingDef[]): Disposer;
  get<T = unknown>(key: string): Promise<T>;
  set(key: string, value: unknown): Promise<void>;
  onChange(key: string, handler: (value: unknown) => void): Disposer;
  /** Read-only view of core settings a plugin may need. */
  core(): Promise<{
    weightUnit: WeightUnit;
    defaultRestSeconds: number;
    weekStartsOn: 0 | 1;
    backupNudgeDays: number;
  }>;
}

// ---------- Plugin storage ----------
export interface PluginStore {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>; // value must be structured-cloneable JSON (no Dates, Maps, functions)
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

// ---------- Platform ----------
export interface PluginPlatform {
  now(): number; // ms since epoch; use this, not Date.now(), so tests can fake it
  playChime(): Promise<void>; // plays only while the app is visible
  haptic(kind: 'light' | 'success'): void; // no-op on the web today
  isVisible(): boolean;
  /** True when the browser has promised to keep our data. False if unknown. */
  isPersisted(): Promise<boolean>;
  shareOrDownload(file: {
    name: string;
    blob: Blob;
  }): Promise<'shared' | 'downloaded' | 'cancelled'>;
}

// ---------- Backup (privileged) ----------
export interface RestorePreview {
  schemaVersion: number;
  exportedAt: IsoDateTime;
  counts: { exercises: number; routines: number; workouts: number; sets: number };
  currentCounts: { exercises: number; routines: number; workouts: number; sets: number };
  hasInProgressWorkout: boolean; // current data has an unfinished workout that will be lost
}
export interface BackupApi {
  createBackupBlob(): Promise<{ name: string; blob: Blob }>; // also sets core.lastBackupAt
  previewRestore(file: File): Promise<RestorePreview>; // throws RestoreError with a plain message
  restore(file: File): Promise<void>; // replaces everything; emits data.restored
  canUndoRestore(): Promise<boolean>;
  undoRestore(): Promise<void>;
}

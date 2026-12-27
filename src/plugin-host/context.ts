import type {
  BackupApi,
  Capability,
  CoreEventName,
  CoreEvents,
  Disposer,
  HistoryQuery,
  Id,
  Plugin,
  PluginContext,
  PluginPlatform,
  PluginStore,
  SettingDef,
  SettingsApi,
  UiApi,
  WorkoutsApi,
} from '../plugin-api';
import { PLUGIN_API_VERSION } from '../plugin-api';
import type { EventBus } from '../core/events/eventBus';
import type { SettingsService } from '../core/services/settingsService';
import type { PluginRepository } from './host';
import type { ExtensionPoints } from './extensionPoints';

export interface ContextDeps {
  repository: PluginRepository;
  events: EventBus<CoreEvents>;
  settings: SettingsService;
  history: HistoryQuery;
  platform: PluginPlatform;
  extensions: ExtensionPoints;
  toast(message: string, opts?: { durationMs?: number }): void;
  confirm: UiApi['confirm'];
  /** Handed only to built-in plugins that ask for the 'backup' capability. */
  backup?: BackupApi;
  /** Deletes a workout. Only reachable through the confirmed `ctx.workouts.requestDelete`. */
  deleteWorkout?: (workoutId: Id) => Promise<void>;
  log?: PluginLogger;
}

export interface PluginLogger {
  info(pluginId: string, msg: string, data?: unknown): void;
  warn(pluginId: string, msg: string, data?: unknown): void;
  error(pluginId: string, msg: string, data?: unknown): void;
}

export const consoleLogger: PluginLogger = {
  info: (id, msg, data) => console.info(`[plugin ${id}] ${msg}`, data ?? ''),
  warn: (id, msg, data) => console.warn(`[plugin ${id}] ${msg}`, data ?? ''),
  error: (id, msg, data) => console.error(`[plugin ${id}] ${msg}`, data ?? ''),
};

/** True for values that survive a JSON round trip unchanged (no Dates, Maps, functions, undefined). */
export function isPlainJson(value: unknown): boolean {
  if (value === null) return true;
  switch (typeof value) {
    case 'string':
    case 'boolean':
      return true;
    case 'number':
      return Number.isFinite(value);
    case 'object': {
      if (Array.isArray(value)) return value.every(isPlainJson);
      const proto: unknown = Object.getPrototypeOf(value);
      if (proto !== Object.prototype && proto !== null) return false;
      return Object.values(value as Record<string, unknown>).every(isPlainJson);
    }
    default:
      return false;
  }
}

/** A key-value store for one plugin. It can only reach that plugin's rows. */
export function createPluginStore(
  repo: Pick<
    PluginRepository,
    'getPluginValue' | 'setPluginValue' | 'deletePluginValue' | 'listPluginKeys'
  >,
  pluginId: string,
): PluginStore {
  return {
    get: async <T = unknown>(key: string) =>
      (await repo.getPluginValue(pluginId, key)) as T | undefined,
    set: async (key, value) => {
      if (!isPlainJson(value)) throw new Error('Plugin storage only takes plain JSON values.');
      await repo.setPluginValue(pluginId, key, value);
    },
    delete: (key) => repo.deletePluginValue(pluginId, key),
    keys: () => repo.listPluginKeys(pluginId),
  };
}

export interface BuiltContext {
  ctx: PluginContext;
  /** Removes everything the plugin registered. Safe to call more than once. */
  dispose(): void;
}

/** Builds the context one plugin sees. Everything it registers is tracked so it can be undone. */
export function createPluginContext(
  deps: ContextDeps,
  plugin: Plugin,
  granted: readonly Capability[],
): BuiltContext {
  const { id } = plugin.manifest;
  const logger = deps.log ?? consoleLogger;
  const disposers: Disposer[] = [];
  const track = (d: Disposer): Disposer => {
    disposers.push(d);
    return d;
  };
  const prefix = `plugin.${id}.`;
  const screenIds = new Set<string>();

  const ui: UiApi = {
    registerScreen: (def) => {
      if (screenIds.has(def.id)) throw new Error(`Screen "${def.id}" is already registered.`);
      screenIds.add(def.id);
      const remove = deps.extensions.screens.add(id, def);
      return track(() => {
        screenIds.delete(def.id);
        remove();
      });
    },
    registerNavTab: (def) => track(deps.extensions.navTabs.add(id, def)),
    registerSlot: (slot, component, opts) =>
      track(deps.extensions.slots.add(id, { slot, component, order: opts?.order ?? 0 })),
    linkTo: (target) => {
      if ('core' in target) return `#/workout/${encodeURIComponent(target.workoutId)}`;
      const rest = Object.values(target.params ?? {}).map(encodeURIComponent);
      return ['#', 'p', encodeURIComponent(id), encodeURIComponent(target.screenId), ...rest].join(
        '/',
      );
    },
    toast: (message, opts) => deps.toast(message, opts),
    confirm: (opts) => deps.confirm(opts),
  };

  const events = {
    on: <E extends CoreEventName>(
      name: E,
      handler: (payload: CoreEvents[E]) => void | Promise<void>,
    ): Disposer =>
      track(
        deps.events.on(name, async (payload) => {
          try {
            await handler(payload);
          } catch (error) {
            logger.error(id, `Handler for ${name} failed`, error);
          }
        }),
      ),
  };

  const settingDefs = new Map<string, SettingDef>();
  const settings: SettingsApi = {
    register: (defs) => {
      const removers = defs.map((def) => {
        settingDefs.set(def.key, def);
        return deps.extensions.settings.add(id, def);
      });
      return track(() => {
        for (const def of defs) settingDefs.delete(def.key);
        for (const remove of removers) remove();
      });
    },
    get: async <T = unknown>(key: string) => {
      const stored = await deps.settings.getRaw(prefix + key);
      return (stored === undefined ? settingDefs.get(key)?.default : stored) as T;
    },
    set: (key, value) => deps.settings.setRaw(prefix + key, value),
    onChange: (key, handler) =>
      track(
        deps.settings.onChange((fullKey, value) => {
          if (fullKey !== prefix + key) return;
          try {
            handler(value);
          } catch (error) {
            logger.error(id, `Setting handler for ${key} failed`, error);
          }
        }),
      ),
    core: async () => ({
      weightUnit: await deps.settings.get('weightUnit'),
      defaultRestSeconds: await deps.settings.get('defaultRestSeconds'),
      weekStartsOn: await deps.settings.get('weekStartsOn'),
      backupNudgeDays: await deps.settings.get('backupNudgeDays'),
    }),
  };

  const platform: PluginPlatform = {
    now: () => deps.platform.now(),
    playChime: () => deps.platform.playChime(),
    haptic: (kind) => deps.platform.haptic(kind),
    isVisible: () => deps.platform.isVisible(),
    isPersisted: () => deps.platform.isPersisted(),
    shareOrDownload: (file) => deps.platform.shareOrDownload(file),
  };

  const h = deps.history;
  const history: HistoryQuery = {
    listWorkouts: (o) => h.listWorkouts(o),
    getWorkout: (w) => h.getWorkout(w),
    setsForExercise: (e, o) => h.setsForExercise(e, o),
    lastPerformance: (e, o) => h.lastPerformance(e, o),
    piecesForExercise: (e, o) => h.piecesForExercise(e, o),
    workoutDays: (from, to) => h.workoutDays(from, to),
    listExercises: (o) => h.listExercises(o),
    getExercise: (e) => h.getExercise(e),
    convertWeight: (v, from, to) => h.convertWeight(v, from, to),
  };

  const { deleteWorkout } = deps;
  const workouts: WorkoutsApi | null =
    granted.includes('deleteWorkout') && deleteWorkout
      ? {
          requestDelete: async (workoutId) => {
            const yes = await deps.confirm({
              title: 'Delete this workout?',
              message: 'The workout and all of its sets are deleted. This cannot be undone.',
              confirmLabel: 'Delete workout',
              danger: true,
            });
            if (!yes) return false;
            try {
              await deleteWorkout(workoutId);
            } catch (error) {
              logger.error(id, 'Could not delete the workout', error);
              deps.toast("Couldn't delete that workout");
              return false;
            }
            deps.toast('Workout deleted');
            return true;
          },
        }
      : null;

  const ctx: PluginContext = {
    apiVersion: PLUGIN_API_VERSION,
    pluginId: id,
    ui,
    events,
    history,
    exports: { registerFormat: (def) => track(deps.extensions.exportFormats.add(id, def)) },
    settings,
    storage: createPluginStore(deps.repository, id),
    platform,
    log: {
      info: (msg, data) => logger.info(id, msg, data),
      warn: (msg, data) => logger.warn(id, msg, data),
      error: (msg, data) => logger.error(id, msg, data),
    },
    // Only plugins the registry marks built-in and that asked for 'backup' get the backup core.
    ...(granted.includes('backup') && deps.backup ? { backup: deps.backup } : {}),
    // Likewise 'deleteWorkout': the plugin can only ask; the core confirms and deletes.
    ...(workouts ? { workouts } : {}),
  };

  deps.extensions.contexts.set(id, ctx);

  return {
    ctx,
    dispose: () => {
      deps.extensions.contexts.delete(id);
      const all = disposers.splice(0).reverse();
      for (const d of all) {
        try {
          d();
        } catch (error) {
          logger.error(id, 'Cleanup failed', error);
        }
      }
    },
  };
}

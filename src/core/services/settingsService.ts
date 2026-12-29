import type { Id } from '../model/types';
import type { Repository } from '../../storage/repository';

export type WeightUnit = 'lb' | 'kg';
export type WeekStart = 0 | 1;
export type ScreenAwake = 'off' | 'workout' | '2min' | '5min' | '10min';

/** Core settings and their defaults (docs/data-model.md section 4.3). */
export interface CoreSettings {
  weightUnit: WeightUnit;
  weightStep: number;
  defaultRestSeconds: number;
  disabledPlugins: string[];
  lastBackupAt: string | null;
  backupNudgeDays: number;
  weekStartsOn: WeekStart;
  /** Old on/off choice. Nothing writes it now; it only seeds `screenAwake` when that is unset. */
  keepScreenOn: boolean;
  screenAwake: ScreenAwake;
  /** Ask "How hard was this workout?" after Finish (fix 18e). */
  askSessionEffort: boolean;
  /** Shows Effort (0–10) on each round of a rounds card (fix 43c). */
  rateEachRound: boolean;
  doneExercises: { workoutId: Id; workoutExerciseIds: Id[] } | null;
}

export const CORE_SETTING_DEFAULTS: Readonly<CoreSettings> = {
  weightUnit: 'lb',
  weightStep: 5,
  defaultRestSeconds: 120,
  disabledPlugins: [],
  lastBackupAt: null,
  backupNudgeDays: 7,
  weekStartsOn: 0,
  keepScreenOn: false,
  screenAwake: 'off',
  askSessionEffort: true,
  rateEachRound: false,
  doneExercises: null,
};

export type CoreSettingName = keyof CoreSettings;

/** Called after a value is saved. `key` is the full stored key, e.g. "core.weightUnit". */
export type SettingChangeListener = (key: string, value: unknown) => void;

const storedKey = (name: CoreSettingName): string => `core.${name}`;

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Checks a stored value has the right shape; anything else falls back to the default. */
const validators: { [K in CoreSettingName]: (v: unknown) => v is CoreSettings[K] } = {
  weightUnit: (v): v is WeightUnit => v === 'lb' || v === 'kg',
  weightStep: (v): v is number => isFiniteNumber(v) && v > 0,
  defaultRestSeconds: (v): v is number => isFiniteNumber(v) && v >= 0,
  disabledPlugins: (v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string'),
  lastBackupAt: (v): v is string | null => v === null || typeof v === 'string',
  backupNudgeDays: (v): v is number => isFiniteNumber(v) && v >= 0,
  weekStartsOn: (v): v is WeekStart => v === 0 || v === 1,
  keepScreenOn: (v): v is boolean => typeof v === 'boolean',
  screenAwake: (v): v is ScreenAwake =>
    v === 'off' || v === 'workout' || v === '2min' || v === '5min' || v === '10min',
  askSessionEffort: (v): v is boolean => typeof v === 'boolean',
  rateEachRound: (v): v is boolean => typeof v === 'boolean',
  doneExercises: (v): v is { workoutId: Id; workoutExerciseIds: Id[] } | null =>
    v === null ||
    (typeof v === 'object' &&
      v !== null &&
      typeof (v as { workoutId?: unknown }).workoutId === 'string' &&
      Array.isArray((v as { workoutExerciseIds?: unknown }).workoutExerciseIds) &&
      (v as { workoutExerciseIds: unknown[] }).workoutExerciseIds.every(
        (x) => typeof x === 'string',
      )),
};

export interface SettingsService {
  /** A core setting, or its default when unset or unreadable. */
  get<K extends CoreSettingName>(name: K): Promise<CoreSettings[K]>;
  /** Saves a core setting and tells listeners. Throws if the value has the wrong shape. */
  set<K extends CoreSettingName>(name: K, value: CoreSettings[K]): Promise<void>;
  /** Any stored key, for plugin settings ("plugin.<id>.*"). `undefined` when unset. */
  getRaw(key: string): Promise<unknown>;
  setRaw(key: string, value: unknown): Promise<void>;
  /** Listen for every saved change. Returns a function that stops listening. */
  onChange(listener: SettingChangeListener): () => void;
}

export function createSettingsService(
  repo: Pick<Repository, 'getSetting' | 'setSetting'>,
): SettingsService {
  const listeners = new Set<SettingChangeListener>();

  const notify = (key: string, value: unknown): void => {
    for (const listener of [...listeners]) {
      try {
        listener(key, value);
      } catch {
        // One broken listener must not stop the others or fail the save.
      }
    }
  };

  const get = async <K extends CoreSettingName>(name: K): Promise<CoreSettings[K]> => {
    const stored = await repo.getSetting(storedKey(name));
    if (validators[name](stored)) return stored;
    if (name === 'screenAwake') {
      // A phone that had the old checkbox on keeps its behavior.
      const old = await repo.getSetting(storedKey('keepScreenOn'));
      return (old === true ? 'workout' : 'off') as CoreSettings[K];
    }
    const fallback = CORE_SETTING_DEFAULTS[name];
    return (Array.isArray(fallback) ? [...fallback] : fallback) as CoreSettings[K];
  };

  const set = async <K extends CoreSettingName>(name: K, value: CoreSettings[K]): Promise<void> => {
    if (!validators[name](value)) throw new Error(`Invalid value for setting ${storedKey(name)}`);
    await repo.setSetting(storedKey(name), value);
    notify(storedKey(name), value);
  };

  return {
    get,
    set,
    getRaw: (key) => repo.getSetting(key),
    setRaw: async (key, value) => {
      await repo.setSetting(key, value);
      notify(key, value);
    },
    onChange: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

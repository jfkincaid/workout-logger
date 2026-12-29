import { describe, expect, it, vi } from 'vitest';
import {
  CORE_SETTING_DEFAULTS,
  createSettingsService,
  type CoreSettingName,
  type CoreSettings,
} from './settingsService';

function fakeRepo() {
  const store = new Map<string, unknown>();
  return {
    store,
    getSetting: (key: string): Promise<unknown> => Promise.resolve(store.get(key)),
    setSetting: (key: string, value: unknown): Promise<void> => {
      store.set(key, value);
      return Promise.resolve();
    },
  };
}

describe('settingsService', () => {
  it('returns the documented defaults when nothing is stored', async () => {
    const svc = createSettingsService(fakeRepo());
    expect(await svc.get('weightUnit')).toBe('lb');
    expect(await svc.get('weightStep')).toBe(5);
    expect(await svc.get('defaultRestSeconds')).toBe(120);
    expect(await svc.get('disabledPlugins')).toEqual([]);
    expect(await svc.get('lastBackupAt')).toBeNull();
    expect(await svc.get('backupNudgeDays')).toBe(7);
    expect(await svc.get('weekStartsOn')).toBe(0);
    expect(await svc.get('keepScreenOn')).toBe(false);
    expect(await svc.get('screenAwake')).toBe('off');
    expect(await svc.get('askSessionEffort')).toBe(true);
    expect(await svc.get('rateEachRound')).toBe(false);
    expect(await svc.get('doneExercises')).toBeNull();
  });

  it('does not hand out the shared default array', async () => {
    const svc = createSettingsService(fakeRepo());
    const list = await svc.get('disabledPlugins');
    list.push('x');
    expect(CORE_SETTING_DEFAULTS.disabledPlugins).toEqual([]);
    expect(await svc.get('disabledPlugins')).toEqual([]);
  });

  const roundTrips: { [K in CoreSettingName]: CoreSettings[K] } = {
    weightUnit: 'kg',
    weightStep: 2.5,
    defaultRestSeconds: 90,
    disabledPlugins: ['calendar'],
    lastBackupAt: '2026-01-01T10:00:00.000Z',
    backupNudgeDays: 14,
    weekStartsOn: 1,
    keepScreenOn: true,
    screenAwake: '5min',
    askSessionEffort: false,
    rateEachRound: true,
    doneExercises: { workoutId: 'w1', workoutExerciseIds: ['a', 'b'] },
  };

  it.each(Object.keys(roundTrips) as CoreSettingName[])('round trips %s', async (name) => {
    const repo = fakeRepo();
    const svc = createSettingsService(repo);
    await svc.set(name, roundTrips[name] as never);
    expect(await svc.get(name)).toEqual(roundTrips[name]);
    expect(repo.store.get(`core.${name}`)).toEqual(roundTrips[name]);
  });

  it('falls back to the default when the stored value has the wrong shape', async () => {
    const repo = fakeRepo();
    repo.store.set('core.weightUnit', 'stone');
    repo.store.set('core.keepScreenOn', 'yes');
    const svc = createSettingsService(repo);
    expect(await svc.get('weightUnit')).toBe('lb');
    expect(await svc.get('keepScreenOn')).toBe(false);
  });

  it('refuses a non-boolean askSessionEffort and falls back to true', async () => {
    const repo = fakeRepo();
    const svc = createSettingsService(repo);
    await expect(svc.set('askSessionEffort', 'no' as never)).rejects.toThrow();
    repo.store.set('core.askSessionEffort', 'no');
    expect(await svc.get('askSessionEffort')).toBe(true);
  });

  it('refuses a non-boolean rateEachRound and falls back to false', async () => {
    const repo = fakeRepo();
    const svc = createSettingsService(repo);
    await expect(svc.set('rateEachRound', 'yes' as never)).rejects.toThrow();
    repo.store.set('core.rateEachRound', 'yes');
    expect(await svc.get('rateEachRound')).toBe(false);
  });

  it('maps the old keepScreenOn setting to screenAwake until screenAwake is saved', async () => {
    const repo = fakeRepo();
    const svc = createSettingsService(repo);
    expect(await svc.get('screenAwake')).toBe('off');
    repo.store.set('core.keepScreenOn', false);
    expect(await svc.get('screenAwake')).toBe('off');
    repo.store.set('core.keepScreenOn', true);
    expect(await svc.get('screenAwake')).toBe('workout');
    repo.store.set('core.screenAwake', 'bogus');
    expect(await svc.get('screenAwake')).toBe('workout');
    repo.store.set('core.screenAwake', '2min');
    expect(await svc.get('screenAwake')).toBe('2min');
    repo.store.set('core.screenAwake', 'off');
    expect(await svc.get('screenAwake')).toBe('off');
  });

  it('refuses to save a value with the wrong shape', async () => {
    const repo = fakeRepo();
    const svc = createSettingsService(repo);
    await expect(svc.set('weekStartsOn', 3 as never)).rejects.toThrow();
    expect(repo.store.has('core.weekStartsOn')).toBe(false);
  });

  it('refuses a bad doneExercises value and ignores a bad stored one', async () => {
    const repo = fakeRepo();
    const svc = createSettingsService(repo);
    await expect(
      svc.set('doneExercises', { workoutId: 1, workoutExerciseIds: [] } as never),
    ).rejects.toThrow();
    await expect(
      svc.set('doneExercises', { workoutId: 'w', workoutExerciseIds: [3] } as never),
    ).rejects.toThrow();
    repo.store.set('core.doneExercises', { workoutId: 'w' });
    expect(await svc.get('doneExercises')).toBeNull();
  });

  it('reads and writes plugin keys as they are', async () => {
    const svc = createSettingsService(fakeRepo());
    expect(await svc.getRaw('plugin.rest-timer.sound')).toBeUndefined();
    await svc.setRaw('plugin.rest-timer.sound', { on: true });
    expect(await svc.getRaw('plugin.rest-timer.sound')).toEqual({ on: true });
  });

  it('tells listeners about core and plugin changes, and stops after unsubscribe', async () => {
    const svc = createSettingsService(fakeRepo());
    const seen = vi.fn();
    const stop = svc.onChange(seen);
    await svc.set('weightStep', 10);
    await svc.setRaw('plugin.a.b', 1);
    expect(seen).toHaveBeenNthCalledWith(1, 'core.weightStep', 10);
    expect(seen).toHaveBeenNthCalledWith(2, 'plugin.a.b', 1);
    stop();
    await svc.set('weightStep', 15);
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('keeps notifying other listeners when one throws', async () => {
    const svc = createSettingsService(fakeRepo());
    const good = vi.fn();
    svc.onChange(() => {
      throw new Error('boom');
    });
    svc.onChange(good);
    await svc.set('keepScreenOn', true);
    expect(good).toHaveBeenCalledWith('core.keepScreenOn', true);
  });
});

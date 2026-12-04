import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../core/events/eventBus';
import type { CoreEvents } from '../core/events/types';
import { createSettingsService } from '../core/services/settingsService';
import type { HistoryQuery, Plugin, PluginContext, PluginPlatform } from '../plugin-api';
import type { RegistryEntry } from '../plugins/registry';
import { createExtensionPoints } from './extensionPoints';
import { startPlugins, type HostDeps, type PluginRepository } from './host';
import { manifest, migrating, plain, throwingActivate, writer } from './__fixtures__/dummyPlugins';

function memoryRepo() {
  const data = new Map<string, unknown>();
  const meta = new Map<string, number>();
  const settings = new Map<string, unknown>();
  const k = (id: string, key: string): string => `${id}\u0000${key}`;
  const repo: PluginRepository & {
    getSetting(key: string): Promise<unknown>;
    setSetting(key: string, value: unknown): Promise<void>;
  } = {
    getPluginValue: async (id, key) => data.get(k(id, key)),
    setPluginValue: async (id, key, value) => void data.set(k(id, key), value),
    deletePluginValue: async (id, key) => void data.delete(k(id, key)),
    listPluginKeys: async (id) =>
      [...data.keys()].filter((x) => x.startsWith(`${id}\u0000`)).map((x) => x.split('\u0000')[1]!),
    getPluginMeta: async (id) => {
      const v = meta.get(id);
      return v === undefined ? undefined : { pluginId: id, dataVersion: v };
    },
    setPluginMeta: async (rec) => void meta.set(rec.pluginId, rec.dataVersion),
    transaction: async (fn) => fn(),
    getSetting: async (key) => settings.get(key),
    setSetting: async (key, value) => void settings.set(key, value),
  };
  return { repo, data, meta, settings };
}

function setup(disabledPlugins: string[] = []) {
  const store = memoryRepo();
  const events = new EventBus<CoreEvents>();
  const platform: PluginPlatform = {
    now: () => 0,
    playChime: async () => undefined,
    haptic: () => undefined,
    isVisible: () => true,
    isPersisted: async () => false,
    shareOrDownload: async () => 'downloaded',
  };
  const history = {} as HistoryQuery;
  const toast = vi.fn();
  const extensions = createExtensionPoints();
  const deps: HostDeps = {
    repository: store.repo,
    events,
    settings: createSettingsService(store.repo),
    history,
    platform,
    extensions,
    toast,
    confirm: async () => true,
    disabledPlugins,
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  };
  return { ...store, deps, toast, extensions, events };
}

const entry = (plugin: RegistryEntry['plugin'], builtIn = true): RegistryEntry => ({
  plugin,
  builtIn,
});

describe('plugin statuses', () => {
  it('reports active', async () => {
    const { deps } = setup();
    const result = await startPlugins(deps, [entry(plain('good'))]);
    expect(result).toEqual([
      { id: 'good', name: 'Plugin good', status: 'active', required: false },
    ]);
  });

  it('reports disabled, except for a required plugin', async () => {
    const { deps } = setup(['off', 'must']);
    const result = await startPlugins(deps, [
      entry(plain('off')),
      entry(plain('must', { required: true })),
    ]);
    expect(result.map((r) => r.status)).toEqual(['disabled', 'active']);
  });

  it('reports needs update for another API version', async () => {
    const { deps } = setup();
    const result = await startPlugins(deps, [entry(plain('old', { apiVersion: 99 }))]);
    expect(result[0]?.status).toBe('needs update');
  });

  it('reports not allowed when a plugin that is not built in asks for a capability', async () => {
    const { deps } = setup();
    const result = await startPlugins(deps, [
      entry(plain('sneaky', { capabilities: ['backup'] }), false),
      entry(plain('trusted', { capabilities: ['backup'] }), true),
    ]);
    expect(result.map((r) => r.status)).toEqual(['not allowed', 'active']);
  });

  it('reports not allowed when a plugin that is not built in asks for deleteWorkout', async () => {
    const { deps } = setup();
    const result = await startPlugins(deps, [
      entry(plain('sneaky', { capabilities: ['deleteWorkout'] }), false),
      entry(plain('trusted', { capabilities: ['deleteWorkout'] }), true),
    ]);
    expect(result.map((r) => r.status)).toEqual(['not allowed', 'active']);
  });

  it('reports failed when activate throws, and cleans up what it registered', async () => {
    const { deps, toast, extensions, events } = setup();
    const result = await startPlugins(deps, [entry(throwingActivate('bad')), entry(plain('next'))]);
    expect(result.map((r) => [r.id, r.status])).toEqual([
      ['bad', 'failed'],
      ['next', 'active'],
    ]);
    expect(toast).toHaveBeenCalledWith('Plugin bad failed to start');
    expect(extensions.screens.list()).toHaveLength(0);
    expect(extensions.slots.list()).toHaveLength(0);
    // The set.logged handler was removed: emitting reaches nobody and nothing throws.
    await expect(events.emit('workout.deleted', { workoutId: 'w' })).resolves.toBeUndefined();
  });

  it('reports broken for a bad id or a repeated id', async () => {
    const { deps } = setup();
    const result = await startPlugins(deps, [
      entry(plain('Bad_Id')),
      entry(plain('dup')),
      entry({ manifest: manifest('dup'), activate: () => undefined }),
    ]);
    expect(result.map((r) => r.status)).toEqual(['broken', 'active', 'broken']);
  });
});

describe('data migration', () => {
  it('runs each step once, in order, and saves the new version', async () => {
    const { deps, meta } = setup();
    const steps: Array<[number, number]> = [];
    await startPlugins(deps, [entry(migrating('mig', steps))]);
    expect(steps).toEqual([
      [0, 1],
      [1, 2],
      [2, 3],
    ]);
    expect(meta.get('mig')).toBe(3);
    // Starting again runs nothing more.
    await startPlugins(deps, [entry(migrating('mig', steps))]);
    expect(steps).toHaveLength(3);
  });

  it('starts from the stored version', async () => {
    const { deps, meta } = setup();
    meta.set('mig', 2);
    const steps: Array<[number, number]> = [];
    await startPlugins(deps, [entry(migrating('mig', steps))]);
    expect(steps).toEqual([[2, 3]]);
  });

  it('leaves data unchanged when a step fails, and skips the plugin', async () => {
    const { deps, data, meta } = setup();
    data.set('mig\u0000old', 'keep');
    const steps: Array<[number, number]> = [];
    const result = await startPlugins(deps, [
      entry(migrating('mig', steps, 1)),
      entry(plain('next')),
    ]);
    expect(result.map((r) => r.status)).toEqual(['failed', 'active']);
    expect(steps).toEqual([
      [0, 1],
      [1, 2],
    ]);
    expect([...data.entries()]).toEqual([['mig\u0000old', 'keep']]);
    expect(meta.has('mig')).toBe(false);
  });
});

describe('isolation', () => {
  it('keeps two plugins storage and settings apart', async () => {
    const { deps, data, settings } = setup();
    await startPlugins(deps, [entry(writer('one', 'A')), entry(writer('two', 'B'))]);
    expect(data.get('one\u0000shared-name')).toBe('A');
    expect(data.get('two\u0000shared-name')).toBe('B');
    expect(settings.get('plugin.one.shared-name')).toBe('A');
    expect(settings.get('plugin.two.shared-name')).toBe('B');
  });

  it('lets a plugin list only its own keys and rejects non-JSON values', async () => {
    const { deps } = setup();
    let keys: string[] = [];
    let error: unknown;
    await startPlugins(deps, [
      entry(writer('one', 'A')),
      entry({
        manifest: manifest('two'),
        async activate(ctx) {
          await ctx.storage.set('mine', 1);
          keys = await ctx.storage.keys();
          error = await ctx.storage.set('bad', new Date()).catch((e: unknown) => e);
        },
      }),
    ]);
    expect(keys).toEqual(['mine']);
    expect(error).toBeInstanceOf(Error);
  });

  it('uses a registered default until the setting is saved, and reports changes', async () => {
    const { deps } = setup();
    const seen: unknown[] = [];
    let first: unknown;
    await startPlugins(deps, [
      entry({
        manifest: manifest('prefs'),
        async activate(ctx) {
          ctx.settings.register([{ key: 'on', label: 'On', type: 'boolean', default: true }]);
          ctx.settings.onChange('on', (v) => seen.push(v));
          first = await ctx.settings.get('on');
          await ctx.settings.set('on', false);
        },
      }),
    ]);
    expect(first).toBe(true);
    expect(seen).toEqual([false]);
  });

  it('logs a throwing event handler and keeps others running', async () => {
    const { deps, events } = setup();
    const later = vi.fn();
    await startPlugins(deps, [
      entry({
        manifest: manifest('noisy'),
        activate(ctx) {
          ctx.events.on('workout.deleted', () => {
            throw new Error('handler');
          });
          ctx.events.on('workout.deleted', later);
        },
      }),
    ]);
    await events.emit('workout.deleted', { workoutId: 'w' });
    expect(later).toHaveBeenCalledOnce();
    expect(deps.log?.error).toHaveBeenCalled();
  });
});

describe('deleteWorkout capability', () => {
  /** Starts one built-in plugin and hands back the context it was given. */
  async function start(
    caps: ('deleteWorkout' | 'backup')[],
    over: Partial<HostDeps> = {},
  ): Promise<{ ctx: PluginContext | null; deps: HostDeps; toast: ReturnType<typeof vi.fn> }> {
    const { deps, toast } = setup();
    const merged: HostDeps = { ...deps, ...over };
    let ctx: PluginContext | null = null;
    const plugin: Plugin = {
      manifest: manifest('asker', { capabilities: caps }),
      activate: (c) => {
        ctx = c;
      },
    };
    await startPlugins(merged, [entry(plugin)]);
    return { ctx, deps: merged, toast };
  }

  it('gives a built-in plugin that asked for it ctx.workouts', async () => {
    const { ctx } = await start(['deleteWorkout'], { deleteWorkout: async () => undefined });
    expect(typeof ctx?.workouts?.requestDelete).toBe('function');
  });

  it('gives nothing without the capability', async () => {
    const { ctx } = await start([], { deleteWorkout: async () => undefined });
    expect(ctx?.workouts).toBeUndefined();
  });

  it('deletes nothing and returns false on Cancel', async () => {
    const deleteWorkout = vi.fn(async () => undefined);
    const confirm = vi.fn(async () => false);
    const { ctx } = await start(['deleteWorkout'], { deleteWorkout, confirm });
    await expect(ctx?.workouts?.requestDelete('w1')).resolves.toBe(false);
    expect(deleteWorkout).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith({
      title: 'Delete this workout?',
      message: 'The workout and all of its sets are deleted. This cannot be undone.',
      confirmLabel: 'Delete workout',
      danger: true,
    });
  });

  it('deletes once and returns true on yes', async () => {
    const deleteWorkout = vi.fn(async () => undefined);
    const { ctx, toast } = await start(['deleteWorkout'], { deleteWorkout });
    await expect(ctx?.workouts?.requestDelete('w1')).resolves.toBe(true);
    expect(deleteWorkout).toHaveBeenCalledExactlyOnceWith('w1');
    expect(toast).toHaveBeenCalledWith('Workout deleted');
  });

  it('returns false and toasts when the delete fails', async () => {
    const deleteWorkout = vi.fn(async () => {
      throw new Error('boom');
    });
    const { ctx, toast, deps } = await start(['deleteWorkout'], { deleteWorkout });
    await expect(ctx?.workouts?.requestDelete('w1')).resolves.toBe(false);
    expect(toast).toHaveBeenCalledWith("Couldn't delete that workout");
    expect(deps.log?.error).toHaveBeenCalled();
  });
});

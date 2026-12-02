import type { Plugin, PluginManifest } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';

export function manifest(id: string, extra: Partial<PluginManifest> = {}): PluginManifest {
  return { id, name: `Plugin ${id}`, version: '1.0.0', apiVersion: PLUGIN_API_VERSION, ...extra };
}

/** A plugin that does nothing. */
export const plain = (id: string, extra: Partial<PluginManifest> = {}): Plugin => ({
  manifest: manifest(id, extra),
  activate: () => undefined,
});

/** A plugin whose `activate` registers things, then throws. */
export const throwingActivate = (id: string): Plugin => ({
  manifest: manifest(id),
  activate(ctx) {
    ctx.ui.registerScreen({ id: 'main', title: 'Main', component: () => null });
    ctx.ui.registerSlot('home.banner', () => null);
    ctx.events.on('set.logged', () => undefined);
    throw new Error('boom');
  },
});

/** A plugin that writes to its own storage and settings on start. */
export const writer = (id: string, value: string): Plugin => ({
  manifest: manifest(id),
  async activate(ctx) {
    await ctx.storage.set('shared-name', value);
    await ctx.settings.set('shared-name', value);
  },
});

/** A plugin with three data versions that records the steps it was asked to run. */
export const migrating = (id: string, steps: Array<[number, number]>, failAt?: number): Plugin => ({
  manifest: manifest(id, { dataVersion: 3 }),
  async migrateData(from, to, store) {
    steps.push([from, to]);
    await store.set(`step-${from}`, to);
    if (from === failAt) throw new Error('migration failed');
  },
  activate: () => undefined,
});

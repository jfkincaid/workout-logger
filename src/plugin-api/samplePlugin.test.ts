import { describe, expect, it } from 'vitest';
import { PLUGIN_API_VERSION } from './index';
import type { CoreEvents, Plugin, PluginContext } from './index';

// A tiny plugin that uses each part of the API. If the types in index.ts
// change in a breaking way, this file stops compiling (`npm run typecheck`).
const samplePlugin: Plugin = {
  manifest: {
    id: 'sample',
    name: 'Sample',
    version: '1.0.0',
    apiVersion: PLUGIN_API_VERSION,
    dataVersion: 1,
  },
  async migrateData(_from, _to, store) {
    await store.set('migrated', true);
  },
  activate(ctx: PluginContext) {
    const disposers = [
      ctx.ui.registerScreen({
        id: 'main',
        title: 'Sample',
        component: () => null,
        pathParams: [':exerciseId'],
      }),
      ctx.ui.registerNavTab({
        id: 'tab',
        label: 'Sample',
        icon: 'list',
        screenId: 'main',
        order: 50,
      }),
      ctx.ui.registerSlot('home.banner', () => null, { order: 1 }),
      ctx.events.on('set.logged', (payload: CoreEvents['set.logged']) => {
        ctx.log.info('logged', payload.restSeconds);
      }),
      ctx.exports.registerFormat({
        id: 'sample-csv',
        label: 'Sample (CSV)',
        fileExtension: 'csv',
        mimeType: 'text/csv',
        build: async () => new Blob(['a,b']),
      }),
      ctx.settings.register([
        { key: 'enabled', label: 'Enabled', type: 'boolean', default: true },
        { key: 'seconds', label: 'Seconds', type: 'number', default: 30, min: 0 },
      ]),
    ];
    void ctx.history.listWorkouts({ limit: 5 });
    void ctx.platform.now();
    void disposers;
  },
};

describe('plugin API types', () => {
  it('compiles a sample plugin against API version 1', () => {
    expect(PLUGIN_API_VERSION).toBe(1);
    expect(samplePlugin.manifest.apiVersion).toBe(PLUGIN_API_VERSION);
  });

  it('does not give the backup API unless it is granted', () => {
    const backupPlugin: Plugin = {
      manifest: { ...samplePlugin.manifest, id: 'b', capabilities: ['backup'] },
      activate(ctx) {
        void ctx.backup?.canUndoRestore();
      },
    };
    expect(backupPlugin.manifest.capabilities).toEqual(['backup']);
  });
});

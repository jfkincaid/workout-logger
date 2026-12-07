import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../core';
import { createMemoryRepository } from '../core/services/testRepo';
import type { Plugin } from '../plugin-api';
import { createExtensionPoints, PluginHostContext } from '../plugin-host/extensionPoints';
import { startPlugins, type PluginRepository } from '../plugin-host/host';
import { manifest, plain } from '../plugin-host/__fixtures__/dummyPlugins';
import { App } from './App';
import { CoreContext } from './coreContext';
import { layoutTabs, type NavTab } from './nav';

const dummy: Plugin = {
  manifest: manifest('dummy', { name: 'Dummy plugin' }),
  activate(ctx) {
    ctx.ui.registerScreen({
      id: 'main',
      title: 'Dummy screen',
      component: ({ params }) => <p>Dummy screen body {params['id'] ?? ''}</p>,
      pathParams: [':id'],
    });
    ctx.ui.registerScreen({
      id: 'other',
      title: 'Other dummy',
      component: () => <p>Other body</p>,
    });
    ctx.ui.registerNavTab({ id: 'tab', label: 'Dummy', icon: 'plus', screenId: 'main', order: 5 });
    ctx.ui.registerSlot('home.banner', () => <p>Dummy banner</p>);
    ctx.ui.registerSlot('home.banner', () => {
      throw new Error('crash');
    });
    ctx.settings.register([{ key: 'loud', label: 'Dummy loud', type: 'boolean', default: false }]);
  },
};

// The in-memory test repository has no plugin storage, so give the host a small one.
function pluginRepo(): PluginRepository {
  const data = new Map<string, unknown>();
  const meta = new Map<string, number>();
  const k = (id: string, key: string): string => `${id}\u0000${key}`;
  return {
    getPluginValue: async (id, key) => data.get(k(id, key)),
    setPluginValue: async (id, key, value) => void data.set(k(id, key), value),
    deletePluginValue: async (id, key) => void data.delete(k(id, key)),
    listPluginKeys: async () => [],
    getPluginMeta: async (id) => {
      const v = meta.get(id);
      return v === undefined ? undefined : { pluginId: id, dataVersion: v };
    },
    setPluginMeta: async (rec) => void meta.set(rec.pluginId, rec.dataVersion),
    transaction: async (fn) => fn(),
  };
}

async function mount(plugins: Plugin[]) {
  const { repo } = createMemoryRepository();
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const extensions = createExtensionPoints();
  const statuses = await startPlugins(
    {
      repository: pluginRepo(),
      events: core.events,
      settings: core.settings,
      history: core.history,
      platform: { now: () => 0 } as never,
      extensions,
      toast: () => undefined,
      confirm: async () => true,
      disabledPlugins: [],
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    },
    plugins.map((plugin) => ({ plugin, builtIn: true })),
  );
  render(
    <CoreContext.Provider value={core}>
      <PluginHostContext.Provider value={{ extensions, statuses }}>
        <App />
      </PluginHostContext.Provider>
    </CoreContext.Provider>,
  );
  return { core };
}

describe('plugin UI', () => {
  beforeEach(() => {
    window.location.hash = '#/log';
  });
  afterEach(cleanup);

  it('shows a plugin tab, its screen, its slot and its setting', async () => {
    const { core } = await mount([dummy]);
    // Slot: the banner shows on the Log screen, and the crashing one is hidden.
    expect(await screen.findByText('Dummy banner')).toBeTruthy();
    expect(screen.getByText('Start empty workout')).toBeTruthy();

    // Tab: in the bottom bar, opens the screen at #/p/dummy/main/42.
    const tab = screen.getByRole('link', { name: 'Dummy' });
    expect(tab.getAttribute('href')).toBe('#/p/dummy/main');
    window.location.hash = '#/p/dummy/main/42';
    expect(await screen.findByText('Dummy screen body 42')).toBeTruthy();

    // More lists screens without a tab (not the tabbed one, not one needing a param).
    window.location.hash = '#/more';
    expect(await screen.findByText('Other dummy')).toBeTruthy();
    expect(screen.queryByText('Dummy screen')).toBeNull();

    // Setting: shown by type and saved under plugin.<id>.<key>.
    window.location.hash = '#/settings';
    const box = (await screen.findByLabelText('Dummy loud')) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    await waitFor(async () => expect(await core.settings.getRaw('plugin.dummy.loud')).toBe(true));
  });

  it('offers five screen-on choices and saves the one picked', async () => {
    const { core } = await mount([]);
    window.location.hash = '#/settings';
    const select = (await screen.findByLabelText('Keep screen on')) as HTMLSelectElement;
    expect([...select.options].map((o) => o.label)).toEqual([
      'Off',
      'During workout',
      '2 min after last tap',
      '5 min after last tap',
      '10 min after last tap',
    ]);
    fireEvent.change(select, { target: { value: '5min' } });
    await waitFor(async () => expect(await core.settings.get('screenAwake')).toBe('5min'));
  });

  it('shows core settings and saves a change', async () => {
    const { core } = await mount([]);
    window.location.hash = '#/settings';
    const rest = (await screen.findByLabelText(/Default rest/)) as HTMLInputElement;
    await waitFor(() => expect(rest.value).toBe('120'));
    fireEvent.change(rest, { target: { value: '90' } });
    await waitFor(async () => expect(await core.settings.get('defaultRestSeconds')).toBe(90));
    for (const label of [
      'Weight step',
      'Week starts on',
      'Keep screen on',
      'Remind me to back up after',
    ]) {
      expect(screen.getByLabelText(new RegExp(label))).toBeTruthy();
    }
  });

  it('lists plugins, locks required ones, and says toggles take effect after reload', async () => {
    const { core } = await mount([
      dummy,
      plain('locked', { name: 'Locked plugin', required: true }),
    ]);
    window.location.hash = '#/settings';
    expect(await screen.findByText('Locked plugin')).toBeTruthy();
    expect(screen.queryByLabelText('Enable Locked plugin')).toBeNull();
    expect(screen.queryByText(/Takes effect after reload/)).toBeNull();
    const toggle = (await screen.findByLabelText('Enable Dummy plugin')) as HTMLInputElement;
    await waitFor(() => expect(toggle.disabled).toBe(false));
    fireEvent.click(toggle);
    expect(await screen.findByText(/Takes effect after reload/)).toBeTruthy();
    await waitFor(async () =>
      expect(await core.settings.get('disabledPlugins')).toEqual(['dummy']),
    );
  });

  it('says so when a plugin screen is not there', async () => {
    await mount([]);
    window.location.hash = '#/p/nobody/nothing';
    expect(await screen.findByText(/This screen is not available/)).toBeTruthy();
  });
});

describe('layoutTabs', () => {
  const tab = (id: string, order: number): NavTab => ({
    id,
    label: id,
    path: `/p/${id}`,
    order,
    icon: 'plus',
  });

  it('keeps at most five tabs, More last, and puts the rest in overflow', () => {
    const { bar, overflow } = layoutTabs([tab('a', 1), tab('b', 2), tab('c', 3), tab('d', 4)]);
    expect(bar.map((t) => t.id)).toEqual(['log', 'a', 'b', 'routines', 'more']);
    expect(overflow.map((t) => t.id)).toEqual(['c', 'd']);
  });

  it('keeps More in the bar even when a plugin tab sorts after it', () => {
    const { bar } = layoutTabs([tab('late', 200)]);
    expect(bar.map((t) => t.id)).toEqual(['log', 'routines', 'late', 'more']);
  });
});

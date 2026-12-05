import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../core';
import type { Exercise } from '../core/model/types';
import { createMemoryRepository } from '../core/services/testRepo';
import type { Plugin } from '../plugin-api';
import { createExtensionPoints, PluginHostContext } from '../plugin-host/extensionPoints';
import { startPlugins, type PluginRepository } from '../plugin-host/host';
import { manifest } from '../plugin-host/__fixtures__/dummyPlugins';
import { App } from './App';
import { CoreContext } from './coreContext';
import { resetAppHistory } from './router';

// jsdom may lack PointerEvent; this stand-in carries the coordinates the swipe code reads.
if (typeof window.PointerEvent === 'undefined') {
  class FakePointerEvent extends MouseEvent {
    pointerId: number;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.isPrimary = init.isPrimary ?? true;
    }
  }
  (window as unknown as { PointerEvent: unknown }).PointerEvent = FakePointerEvent;
}

const dummy: Plugin = {
  manifest: manifest('dummy', { name: 'Dummy plugin' }),
  activate(ctx) {
    ctx.ui.registerScreen({ id: 'main', title: 'Main', component: () => <p>Main body</p> });
    ctx.ui.registerScreen({ id: 'other', title: 'Other', component: () => <p>Other body</p> });
    ctx.ui.registerNavTab({ id: 'tab', label: 'Dummy', icon: 'plus', screenId: 'main', order: 5 });
  },
};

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

const exercise: Exercise = {
  id: 'e1',
  name: 'My Curl',
  muscle: 'biceps',
  equipment: 'dumbbell',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
} as unknown as Exercise;

async function mount() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(exercise);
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
    [{ plugin: dummy, builtIn: true }],
  );
  const view = render(
    <CoreContext.Provider value={core}>
      <PluginHostContext.Provider value={{ extensions, statuses }}>
        <App />
      </PluginHostContext.Provider>
    </CoreContext.Provider>,
  );
  return view.container;
}

/** Opens `hash` the way the app does, then says whether the app has an earlier screen. */
async function open(hash: string, appHistory: boolean): Promise<void> {
  window.location.hash = hash;
  await new Promise((r) => setTimeout(r, 10));
  if (!appHistory) resetAppHistory();
}

type Point = [number, number];
const base = { pointerId: 1, isPrimary: true, bubbles: true };
const down = (el: Element, [x, y]: Point): void => {
  fireEvent.pointerDown(el, { ...base, clientX: x, clientY: y });
};
const move = (el: Element, [x, y]: Point): void => {
  fireEvent.pointerMove(el, { ...base, clientX: x, clientY: y });
};
const up = (el: Element, [x, y]: Point): void => {
  fireEvent.pointerUp(el, { ...base, clientX: x, clientY: y });
};
function swipe(el: Element, from: Point, to: Point): void {
  down(el, from);
  move(el, to);
  up(el, to);
}

describe('swipe in from the left edge to go back', () => {
  let back: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    window.location.hash = '#/log';
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.querySelectorAll('[aria-modal]').forEach((n) => n.remove());
  });

  it('goes to Log from a workout opened with no app history', async () => {
    const root = await mount();
    await open('#/workout/w1', false);
    await screen.findByText('Back');
    swipe(root.querySelector('main')!, [5, 300], [105, 300]);
    expect(window.location.hash).toBe('#/log');
    expect(back).not.toHaveBeenCalled();
  });

  it('goes to the previous screen when the app has history', async () => {
    const root = await mount();
    await open('#/workout/w1', true);
    swipe(root.querySelector('main')!, [5, 300], [105, 300]);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['starts too far in', [40, 300], [140, 300]],
    ['is too short', [5, 300], [60, 300]],
    ['is too slanted', [5, 300], [105, 380]],
    ['is mostly vertical', [5, 300], [20, 500]],
    ['goes left', [5, 300], [-60, 300]],
  ] as [string, Point, Point][])('does nothing when the swipe %s', async (_name, from, to) => {
    const root = await mount();
    await open('#/workout/w1', true);
    swipe(root.querySelector('main')!, from, to);
    expect(back).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/workout/w1');
  });

  it.each(['#/log', '#/routines', '#/more', '#/p/dummy/main'])(
    'does nothing on the tab root %s',
    async (hash) => {
      const root = await mount();
      await open(hash, true);
      swipe(root.querySelector('main')!, [5, 300], [105, 300]);
      expect(back).not.toHaveBeenCalled();
      expect(window.location.hash).toBe(hash);
    },
  );

  it('does nothing when it starts on a text field', async () => {
    const root = await mount();
    await open('#/library/e1', true);
    const field = await screen.findByLabelText('Name');
    swipe(field, [5, 300], [105, 300]);
    expect(back).not.toHaveBeenCalled();
    // The same swipe on the page itself does go back.
    swipe(root.querySelector('main')!, [5, 300], [105, 300]);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('does nothing while a sheet is open', async () => {
    const root = await mount();
    await open('#/workout/w1', true);
    const sheet = document.createElement('div');
    sheet.setAttribute('aria-modal', 'true');
    document.body.appendChild(sheet);
    swipe(root.querySelector('main')!, [5, 300], [105, 300]);
    expect(back).not.toHaveBeenCalled();
  });

  it('does not go back twice when the screen changed during the swipe', async () => {
    const root = await mount();
    await open('#/workout/w1', true);
    const main = root.querySelector('main')!;
    down(main, [5, 300]);
    move(main, [105, 300]);
    window.location.hash = '#/more';
    up(main, [105, 300]);
    expect(back).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#/more');
  });

  it('does nothing when the gesture is cancelled', async () => {
    const root = await mount();
    await open('#/workout/w1', true);
    const main = root.querySelector('main')!;
    down(main, [5, 300]);
    move(main, [105, 300]);
    fireEvent.pointerCancel(main, { ...base });
    up(main, [105, 300]);
    expect(back).not.toHaveBeenCalled();
  });

  it('shows More as the back link on Settings and swipes to More', async () => {
    const root = await mount();
    await open('#/settings', false);
    await screen.findByText('Settings');
    const link = root.querySelector('main .back-link');
    expect(link?.textContent).toContain('More');
    swipe(root.querySelector('main')!, [5, 300], [105, 300]);
    expect(window.location.hash).toBe('#/more');
  });

  it('shows Back on a plugin screen that is not a tab and swipes to the plugin tab', async () => {
    const root = await mount();
    await open('#/p/dummy/other', false);
    await screen.findByText('Other body');
    const link = screen.getByRole('link', { name: /Back/ });
    expect(link.getAttribute('href')).toBe('#/p/dummy/main');
    swipe(root.querySelector('main')!, [5, 300], [105, 300]);
    await waitFor(() => expect(window.location.hash).toBe('#/p/dummy/main'));
  });
});

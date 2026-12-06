import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { useKeepAwake } from './useKeepAwake';

function Probe({ active }: { active: boolean }) {
  useKeepAwake(active);
  return null;
}

function setup() {
  const { repo } = createMemoryRepository();
  const calls: boolean[] = [];
  const state = { visible: true };
  const platform = {
    setKeepAwake: vi.fn(async (on: boolean) => {
      calls.push(on);
    }),
    isVisible: () => state.visible,
    now: () => Date.parse('2026-12-01T10:00:00Z'),
  };
  const core = createCore({
    repository: repo as never,
    platform: platform as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const ui = (active: boolean) => (
    <CoreContext.Provider value={core}>
      <Probe active={active} />
    </CoreContext.Provider>
  );
  return { core, calls, state, ui };
}

describe('useKeepAwake', () => {
  afterEach(cleanup);

  it('requests a wake lock when the setting is on, and releases it when the workout ends', async () => {
    const { core, calls, ui } = setup();
    await core.settings.set('keepScreenOn', true);
    const view = render(ui(true));
    await waitFor(() => expect(calls).toEqual([true]));
    view.rerender(ui(false));
    await waitFor(() => expect(calls).toEqual([true, false]));
  });

  it('asks for nothing while the setting is off, and reacts when it is turned on', async () => {
    const { core, calls, ui } = setup();
    render(ui(true));
    await act(async () => {
      await Promise.resolve();
    });
    expect(calls.includes(true)).toBe(false);
    await act(async () => {
      await core.settings.set('keepScreenOn', true);
    });
    await waitFor(() => expect(calls).toContain(true));
  });

  it('does nothing when no workout is in progress', async () => {
    const { core, calls, ui } = setup();
    await core.settings.set('keepScreenOn', true);
    render(ui(false));
    await act(async () => {
      await Promise.resolve();
    });
    expect(calls).toEqual([]);
  });

  it('releases when the app is hidden and asks again when it is shown', async () => {
    const { core, calls, ui } = setup();
    await core.settings.set('keepScreenOn', true);
    render(ui(true));
    await waitFor(() => expect(calls).toEqual([true]));
    await act(async () => {
      await core.events.emit('app.hidden', { at: '2026-12-01T10:01:00.000Z' });
    });
    await act(async () => {
      await core.events.emit('app.visible', { at: '2026-12-01T10:02:00.000Z' });
    });
    expect(calls).toEqual([true, false, true]);
  });

  it('fails quietly when the lock cannot be taken', async () => {
    const { core, ui } = setup();
    (core.platform.setKeepAwake as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('no'));
    await core.settings.set('keepScreenOn', true);
    render(ui(true));
    await act(async () => {
      await Promise.resolve();
    });
  });
});

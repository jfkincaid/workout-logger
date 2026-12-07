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
    await core.settings.set('screenAwake', 'workout');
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
      await core.settings.set('screenAwake', 'workout');
    });
    await waitFor(() => expect(calls).toContain(true));
  });

  it('does nothing when no workout is in progress', async () => {
    const { core, calls, ui } = setup();
    await core.settings.set('screenAwake', 'workout');
    render(ui(false));
    await act(async () => {
      await Promise.resolve();
    });
    expect(calls).toEqual([]);
  });

  it('releases when the app is hidden and asks again when it is shown', async () => {
    const { core, calls, ui } = setup();
    await core.settings.set('screenAwake', 'workout');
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
    await core.settings.set('screenAwake', 'workout');
    render(ui(true));
    await act(async () => {
      await Promise.resolve();
    });
  });

  describe('timed choices', () => {
    afterEach(() => {
      cleanup();
      vi.useRealTimers();
    });

    const flush = async (): Promise<void> => {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
    };
    const advance = async (ms: number): Promise<void> => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    };
    const tap = async (): Promise<void> => {
      await act(async () => {
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      });
    };
    const start = async (mode: string) => {
      vi.useFakeTimers();
      const t = setup();
      await t.core.settings.set('screenAwake', mode as never);
      const view = render(t.ui(true));
      await flush();
      return { ...t, view };
    };

    it('Off never asks', async () => {
      const { calls } = await start('off');
      await tap();
      await advance(60 * 60_000);
      expect(calls).toEqual([]);
    });

    it('During workout holds after 30 minutes with no taps and lets go on finish', async () => {
      const { calls, view, ui } = await start('workout');
      expect(calls).toEqual([true]);
      await advance(30 * 60_000);
      expect(calls).toEqual([true]);
      view.rerender(ui(false));
      await flush();
      expect(calls).toEqual([true, false]);
    });

    it.each([
      ['2min', 2],
      ['5min', 5],
      ['10min', 10],
    ])('%s lets go at exactly its time', async (mode, minutes) => {
      const { calls } = await start(mode);
      expect(calls).toEqual([true]);
      await advance(minutes * 60_000 - 1);
      expect(calls).toEqual([true]);
      await advance(1);
      expect(calls).toEqual([true, false]);
    });

    it('a tap moves the release, and a tap after the release asks again', async () => {
      const { calls } = await start('2min');
      await advance(90_000);
      await tap();
      await advance(119_999);
      expect(calls).toEqual([true]);
      await advance(1);
      expect(calls).toEqual([true, false]);
      await tap();
      expect(calls).toEqual([true, false, true]);
      await advance(120_000);
      expect(calls).toEqual([true, false, true, false]);
    });

    it('lets go when hidden and starts over when shown', async () => {
      const { core, calls } = await start('2min');
      await advance(60_000);
      await act(async () => {
        await core.events.emit('app.hidden', { at: '2026-12-01T10:01:00.000Z' });
      });
      expect(calls).toEqual([true, false]);
      await advance(10 * 60_000);
      expect(calls).toEqual([true, false]);
      await act(async () => {
        await core.events.emit('app.visible', { at: '2026-12-01T10:11:00.000Z' });
      });
      expect(calls).toEqual([true, false, true]);
      await advance(119_999);
      expect(calls).toEqual([true, false, true]);
      await advance(1);
      expect(calls).toEqual([true, false, true, false]);
    });

    it('a change in Settings takes effect mid-workout', async () => {
      const { core, calls } = await start('workout');
      await advance(10 * 60_000);
      await act(async () => {
        await core.settings.set('screenAwake', '2min');
      });
      await advance(119_999);
      expect(calls).toEqual([true]);
      await advance(1);
      expect(calls).toEqual([true, false]);
      await act(async () => {
        await core.settings.set('screenAwake', 'workout');
      });
      expect(calls).toEqual([true, false, true]);
      await act(async () => {
        await core.settings.set('screenAwake', 'off');
      });
      expect(calls).toEqual([true, false, true, false]);
    });

    it('still honours an old keepScreenOn of true', async () => {
      vi.useFakeTimers();
      const { core, calls, ui } = setup();
      await core.settings.setRaw('core.keepScreenOn', true);
      render(ui(true));
      await flush();
      expect(calls).toEqual([true]);
    });
  });
});

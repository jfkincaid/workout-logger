import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { CoreEventName, CoreEvents, PluginContext, WorkoutSet } from '../../plugin-api';
import { RestBar } from './RestBar';
import { ENDED_MS, formatClock, OVER_MS, restForSet, RestTimer, STATE_KEY } from './restTimer';
import restTimerPlugin from './index';

type Handler = (payload: never) => void | Promise<void>;

function setup(store = new Map<string, unknown>(), opts: { visible?: boolean } = {}) {
  const handlers = new Map<string, Handler[]>();
  const settings = new Map<string, unknown>();
  const platform = {
    now: () => Date.now(),
    playChime: vi.fn(async () => {}),
    haptic: vi.fn(),
    isVisible: () => visible,
  };
  let visible = opts.visible ?? true;
  const ctx = {
    pluginId: 'rest-timer',
    log: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
    platform,
    storage: {
      get: async (k: string) => store.get(k),
      set: async (k: string, v: unknown) => void store.set(k, v),
      delete: async (k: string) => void store.delete(k),
    },
    settings: { get: async (k: string) => settings.get(k) },
    events: {
      on: (name: string, h: Handler) => {
        handlers.set(name, [...(handlers.get(name) ?? []), h]);
        return () => void 0;
      },
    },
  } as unknown as PluginContext;
  async function emit<E extends CoreEventName>(name: E, payload: CoreEvents[E]): Promise<void> {
    for (const h of handlers.get(name) ?? []) await h(payload as never);
  }
  const logSet = (restSeconds: number, workoutId = 'w1', kind: 'warmup' | 'working' = 'working') =>
    emit('set.logged', { set: { workoutId, kind } as WorkoutSet, restSeconds });
  return {
    ctx,
    store,
    settings,
    platform,
    emit,
    logSet,
    setVisible: (v: boolean) => void (visible = v),
  };
}

const T0 = Date.parse('2026-12-10T09:00:00Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('formatClock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(42_000)).toBe('0:42');
    expect(formatClock(125_000)).toBe('2:05');
    expect(formatClock(-5)).toBe('0:00');
  });
});

describe('restForSet', () => {
  it('applies each warm-up choice', () => {
    expect(restForSet('warmup', 120, 'same')).toBe(120);
    expect(restForSet('warmup', 120, '30')).toBe(30);
    expect(restForSet('warmup', 120, '45')).toBe(45);
    expect(restForSet('warmup', 120, '60')).toBe(60);
    expect(restForSet('warmup', 120, 'off')).toBe(0);
  });
  it('leaves working sets alone, and unknown or missing values mean the same', () => {
    for (const c of ['same', '30', '45', '60', 'off']) {
      expect(restForSet('working', 120, c)).toBe(120);
    }
    expect(restForSet('warmup', 120, 'bogus')).toBe(120);
    expect(restForSet('warmup', 120, undefined)).toBe(120);
  });
});

describe('RestTimer warm-up rest', () => {
  it('default: a warm-up starts the same 2:00 as a working set', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(120, 'w1', 'warmup');
    expect(t.view()).toMatchObject({ kind: 'running', remainingMs: 120_000 });
    t.stop();
  });

  it.each([
    ['30', 30_000],
    ['45', 45_000],
    ['60', 60_000],
  ])('with %s a warm-up starts that rest', async (choice, ms) => {
    const s = setup();
    s.settings.set('warmupRest', choice);
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(120, 'w1', 'warmup');
    expect(t.view()).toMatchObject({ kind: 'running', remainingMs: ms });
    t.stop();
  });

  it('off: a warm-up starts nothing, and a running timer keeps running', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    s.settings.set('warmupRest', 'off');
    await s.logSet(120, 'w1', 'warmup');
    expect(t.view().kind).toBe('idle');
    s.settings.set('warmupRest', 'same');
    await s.logSet(120);
    s.settings.set('warmupRest', 'off');
    vi.advanceTimersByTime(20_000);
    await s.logSet(120, 'w1', 'warmup');
    expect(t.view()).toMatchObject({ kind: 'running', remainingMs: 100_000 });
    t.stop();
  });

  it('working sets are unaffected', async () => {
    const s = setup();
    s.settings.set('warmupRest', '45');
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(120);
    expect(t.view()).toMatchObject({ remainingMs: 120_000 });
    t.stop();
  });

  it('auto-start off still starts nothing after a warm-up', async () => {
    const s = setup();
    s.settings.set('autoStart', false);
    s.settings.set('warmupRest', '45');
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(120, 'w1', 'warmup');
    expect(t.view().kind).toBe('idle');
    expect(s.store.has(STATE_KEY)).toBe(false);
    t.stop();
  });

  it('reload mid-rest shows the warm-up rest left', async () => {
    const s = setup();
    s.settings.set('warmupRest', '45');
    const first = new RestTimer(s.ctx);
    await first.start();
    await s.logSet(120, 'w1', 'warmup');
    first.stop();
    vi.advanceTimersByTime(20_000);
    const second = new RestTimer(setup(s.store).ctx);
    await second.start();
    expect(second.view()).toEqual({ kind: 'running', workoutId: 'w1', remainingMs: 25_000 });
    second.stop();
  });
});

describe('RestTimer', () => {
  it('starts on a logged set and saves the state', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(90);
    expect(t.view()).toEqual({ kind: 'running', workoutId: 'w1', remainingMs: 90_000 });
    expect(s.store.get(STATE_KEY)).toEqual({
      endsAt: T0 + 90_000,
      durationSeconds: 90,
      workoutId: 'w1',
    });
    vi.advanceTimersByTime(30_000);
    expect(t.view()).toMatchObject({ remainingMs: 60_000 });
    t.stop();
  });

  it('does nothing for 0 seconds or when auto-start is off', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(0);
    expect(t.view().kind).toBe('idle');
    s.settings.set('autoStart', false);
    await s.logSet(60);
    expect(t.view().kind).toBe('idle');
    expect(s.store.has(STATE_KEY)).toBe(false);
    t.stop();
  });

  it('adds and takes off 15 seconds, and ends if taken to zero', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(60);
    await t.adjust(15);
    expect(t.view()).toMatchObject({ remainingMs: 75_000 });
    await t.adjust(-15);
    expect(t.view()).toMatchObject({ remainingMs: 60_000 });
    vi.advanceTimersByTime(50_000);
    await t.adjust(-15);
    expect(t.view().kind).toBe('idle');
    expect(s.store.has(STATE_KEY)).toBe(false);
    t.stop();
  });

  it('skips', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(60);
    await t.skip();
    expect(t.view().kind).toBe('idle');
    expect(s.store.has(STATE_KEY)).toBe(false);
    t.stop();
  });

  it('restores a running rest after a reload with the right time left', async () => {
    const s = setup();
    const first = new RestTimer(s.ctx);
    await first.start();
    await s.logSet(90);
    first.stop();
    vi.advanceTimersByTime(20_000);
    const s2 = setup(s.store);
    const second = new RestTimer(s2.ctx);
    await second.start();
    expect(second.view()).toEqual({ kind: 'running', workoutId: 'w1', remainingMs: 70_000 });
    second.stop();
  });

  it('chimes at zero while visible, then clears "Rest over"', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(10);
    await vi.advanceTimersByTimeAsync(10_250);
    expect(s.platform.playChime).toHaveBeenCalledTimes(1);
    expect(s.platform.haptic).toHaveBeenCalledWith('success');
    expect(t.view()).toEqual({ kind: 'over', workoutId: 'w1' });
    expect(s.store.has(STATE_KEY)).toBe(false);
    await vi.advanceTimersByTimeAsync(OVER_MS + 500);
    expect(t.view().kind).toBe('idle');
    t.stop();
  });

  it('skips the chime when it is turned off', async () => {
    const s = setup();
    s.settings.set('chime', false);
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(5);
    await vi.advanceTimersByTimeAsync(5_250);
    expect(s.platform.playChime).not.toHaveBeenCalled();
    expect(t.view().kind).toBe('over');
    t.stop();
  });

  it('ends while hidden: no chime, then "Rest ended" for 10 seconds on return', async () => {
    const s = setup(undefined, { visible: false });
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(30);
    await vi.advanceTimersByTimeAsync(72_000);
    expect(s.platform.playChime).not.toHaveBeenCalled();
    s.setVisible(true);
    await s.emit('app.visible', { at: new Date().toISOString() });
    expect(t.view()).toEqual({ kind: 'ended', workoutId: 'w1', agoMs: 42_000 });
    expect(s.store.has(STATE_KEY)).toBe(false);
    await vi.advanceTimersByTimeAsync(ENDED_MS + 500);
    expect(t.view().kind).toBe('idle');
    t.stop();
  });

  it('hidden then visible after the end shows "Rest ended", never "Rest over"', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(30);
    await vi.advanceTimersByTimeAsync(10_000);
    s.setVisible(false);
    await s.emit('app.hidden', { at: new Date().toISOString() });
    vi.setSystemTime(T0 + 72_000);
    s.setVisible(true);
    // iOS runs the late tick before the visibility event.
    await vi.advanceTimersByTimeAsync(250);
    expect(t.view().kind).toBe('ended');
    await s.emit('app.visible', { at: new Date().toISOString() });
    expect(t.view()).toMatchObject({ kind: 'ended', workoutId: 'w1' });
    expect(s.platform.playChime).not.toHaveBeenCalled();
    expect(s.platform.haptic).not.toHaveBeenCalled();
    t.stop();
  });

  it('a single late tick shows "Rest ended 0:40 ago" with no chime', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(30);
    // The phone slept: the clock jumps 70 s, then one tick runs, app visible.
    vi.setSystemTime(T0 + 70_000);
    await vi.advanceTimersByTimeAsync(250);
    const v = t.view();
    expect(v.kind).toBe('ended');
    expect(v).toMatchObject({ agoMs: 40_250 });
    expect(formatClock(40_250)).toBe('0:41');
    expect(s.platform.playChime).not.toHaveBeenCalled();
    expect(s.platform.haptic).not.toHaveBeenCalled();
    t.stop();
  });

  it('a short trip away that ends before the rest does still chimes on time', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(30);
    await vi.advanceTimersByTimeAsync(5_000);
    await s.emit('app.hidden', { at: '' });
    await vi.advanceTimersByTimeAsync(5_000);
    await s.emit('app.visible', { at: '' });
    await vi.advanceTimersByTimeAsync(20_250);
    expect(s.platform.playChime).toHaveBeenCalledTimes(1);
    expect(t.view().kind).toBe('over');
    t.stop();
  });

  it('shows "Rest ended" when the app is reopened after the end', async () => {
    const s = setup();
    s.store.set(STATE_KEY, { endsAt: T0 - 42_000, durationSeconds: 60, workoutId: 'w1' });
    const t = new RestTimer(s.ctx);
    await t.start();
    expect(t.view()).toEqual({ kind: 'ended', workoutId: 'w1', agoMs: 42_000 });
    t.stop();
  });

  it.each(['workout.finished', 'workout.paused', 'workout.discarded', 'data.restored'] as const)(
    'clears on %s',
    async (name) => {
      const s = setup();
      const t = new RestTimer(s.ctx);
      await t.start();
      await s.logSet(60);
      const payload = {
        'workout.finished': { workoutId: 'w1', at: '' },
        'workout.paused': { workoutId: 'w1', at: '' },
        'workout.discarded': { workoutId: 'w1' },
        'data.restored': { at: '' },
      }[name];
      await s.emit(name, payload as never);
      expect(t.view().kind).toBe('idle');
      expect(s.store.has(STATE_KEY)).toBe(false);
      t.stop();
    },
  );
});

describe('RestBar', () => {
  it('shows the time and the three buttons, and they work', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(60);
    render(<RestBar ctx={s.ctx} workoutId="w1" timer={t} />);
    expect(screen.getByText('1:00')).toBeTruthy();
    fireEvent.click(screen.getByText('+15 s'));
    expect(await screen.findByText('1:15')).toBeTruthy();
    fireEvent.click(screen.getByText('−15 s'));
    expect(await screen.findByText('1:00')).toBeTruthy();
    fireEvent.click(screen.getByText('Skip'));
    await vi.advanceTimersByTimeAsync(300);
    expect(screen.queryByText('Skip')).toBeNull();
    t.stop();
  });

  it('counts down as time passes, and hides for another workout', async () => {
    const s = setup();
    const t = new RestTimer(s.ctx);
    await t.start();
    await s.logSet(60);
    const { container } = render(<RestBar ctx={s.ctx} workoutId="w1" timer={t} />);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(screen.getByText('0:50')).toBeTruthy();
    cleanup();
    const other = render(<RestBar ctx={s.ctx} workoutId="w2" timer={t} />);
    expect(other.container.textContent).toBe('');
    expect(container).toBeTruthy();
    t.stop();
  });
});

describe('plugin', () => {
  it('registers three settings, with the iPhone note, and one header slot', async () => {
    const s = setup();
    const register = vi.fn();
    const registerSlot = vi.fn();
    const ctx = {
      ...s.ctx,
      settings: { ...s.ctx.settings, register },
      ui: { registerSlot },
    } as unknown as PluginContext;
    await restTimerPlugin.activate(ctx);
    expect(registerSlot).toHaveBeenCalledWith('workout.header', expect.any(Function));
    const defs = register.mock.calls[0]?.[0] as {
      key: string;
      default: boolean | string;
      help?: string;
    }[];
    expect(defs.map((d) => [d.key, d.default])).toEqual([
      ['autoStart', true],
      ['warmupRest', 'same'],
      ['chime', true],
    ]);
    expect(
      defs.some(
        (d) => d.help === 'On iPhone, the alert only sounds while the app is open on screen.',
      ),
    ).toBe(true);
    restTimerPlugin.deactivate?.();
  });
});

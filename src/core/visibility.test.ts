import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './events/eventBus';
import type { CoreEvents } from './events/types';
import { watchVisibility } from './visibility';
import type { Platform } from '../platform/platform';

function setup() {
  let cb: ((visible: boolean) => void) | null = null;
  const stop = vi.fn(() => {
    cb = null;
  });
  const now = Date.parse('2026-12-10T09:00:00Z');
  const platform = {
    now: () => now,
    onVisibilityChange: (fn: (visible: boolean) => void) => {
      cb = fn;
      return stop;
    },
  } as unknown as Platform;
  const events = new EventBus<CoreEvents>();
  const seen: string[] = [];
  events.on('app.visible', ({ at }) => void seen.push(`visible ${at}`));
  events.on('app.hidden', ({ at }) => void seen.push(`hidden ${at}`));
  return { platform, events, seen, stop, fire: (v: boolean) => cb?.(v) };
}

describe('watchVisibility', () => {
  it('emits app.hidden and app.visible with the time', async () => {
    const s = setup();
    watchVisibility({ platform: s.platform, events: s.events });
    s.fire(false);
    s.fire(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(s.seen).toEqual(['hidden 2026-12-10T09:00:00.000Z', 'visible 2026-12-10T09:00:00.000Z']);
  });

  it('returns a function that stops listening', () => {
    const s = setup();
    const stop = watchVisibility({ platform: s.platform, events: s.events });
    stop();
    expect(s.stop).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { EventBus } from './eventBus';
import type { CoreEvents } from './types';

describe('EventBus', () => {
  it('delivers typed payloads to handlers', async () => {
    const bus = new EventBus<CoreEvents>();
    const seen: string[] = [];
    bus.on('workout.started', (p) => {
      seen.push(`${p.workoutId}:${p.routineId ?? 'none'}:${p.at}`);
    });
    await bus.emit('workout.started', {
      workoutId: 'w1',
      routineId: null,
      at: '2026-01-01T00:00:00.000Z',
    });
    expect(seen).toEqual(['w1:none:2026-01-01T00:00:00.000Z']);
  });

  it('only calls handlers for the emitted event', async () => {
    const bus = new EventBus<CoreEvents>();
    const finished = vi.fn();
    bus.on('workout.finished', finished);
    await bus.emit('workout.discarded', { workoutId: 'w1' });
    expect(finished).not.toHaveBeenCalled();
  });

  it('stops delivering after unsubscribe, and unsubscribe is safe twice', async () => {
    const bus = new EventBus<CoreEvents>();
    const handler = vi.fn();
    const off = bus.on('routine.changed', handler);
    await bus.emit('routine.changed', { routineId: 'r1' });
    off();
    off();
    await bus.emit('routine.changed', { routineId: 'r1' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('keeps two subscriptions of the same function independent', async () => {
    const bus = new EventBus<CoreEvents>();
    const handler = vi.fn();
    const off1 = bus.on('exercise.changed', handler);
    bus.on('exercise.changed', handler);
    off1();
    await bus.emit('exercise.changed', { exerciseId: 'e1' });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('a throwing handler does not stop the others and is reported', async () => {
    const onHandlerError = vi.fn();
    const bus = new EventBus<CoreEvents>({ onHandlerError });
    const after = vi.fn();
    const boom = new Error('boom');
    bus.on('workout.deleted', () => {
      throw boom;
    });
    bus.on('workout.deleted', after);
    await bus.emit('workout.deleted', { workoutId: 'w1' });
    expect(after).toHaveBeenCalledTimes(1);
    expect(onHandlerError).toHaveBeenCalledWith(boom, 'workout.deleted');
  });

  it('a rejecting handler does not stop the others and is reported', async () => {
    const onHandlerError = vi.fn();
    const bus = new EventBus<CoreEvents>({ onHandlerError });
    const after = vi.fn();
    const boom = new Error('async boom');
    bus.on('app.hidden', () => Promise.reject(boom));
    bus.on('app.hidden', after);
    await bus.emit('app.hidden', { at: '2026-01-01T00:00:00.000Z' });
    expect(after).toHaveBeenCalledTimes(1);
    expect(onHandlerError).toHaveBeenCalledWith(boom, 'app.hidden');
  });

  it('survives a reporter that throws, and works with no reporter', async () => {
    const bus = new EventBus<CoreEvents>({
      onHandlerError: () => {
        throw new Error('reporter broke');
      },
    });
    const after = vi.fn();
    bus.on('data.restored', () => {
      throw new Error('x');
    });
    bus.on('data.restored', after);
    await bus.emit('data.restored', { at: '2026-01-01T00:00:00.000Z' });
    expect(after).toHaveBeenCalledTimes(1);

    const quiet = new EventBus<CoreEvents>();
    quiet.on('app.visible', () => {
      throw new Error('x');
    });
    await expect(
      quiet.emit('app.visible', { at: '2026-01-01T00:00:00.000Z' }),
    ).resolves.toBeUndefined();
  });

  it('a handler that unsubscribes during emit does not break delivery', async () => {
    const bus = new EventBus<CoreEvents>();
    const second = vi.fn();
    const off: () => void = bus.on('workout.edited', () => {
      off();
    });
    bus.on('workout.edited', second);
    await bus.emit('workout.edited', { workoutId: 'w1' });
    expect(second).toHaveBeenCalledTimes(1);
  });
});

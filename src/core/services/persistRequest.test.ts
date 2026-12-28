import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { createExerciseService } from './exerciseService';
import { createSettingsService } from './settingsService';
import { createMemoryRepository } from './testRepo';
import { createWorkoutService } from './workoutService';

function setup(requestPersistentStorage: () => Promise<'granted' | 'denied' | 'unsupported'>) {
  const { repo } = createMemoryRepository();
  const events = new EventBus<CoreEvents>();
  let now = Date.parse('2026-11-30T14:00:00.000Z');
  const clock = () => new Date((now += 1000));
  const workouts = createWorkoutService({
    repository: repo,
    settings: createSettingsService(repo),
    platform: { requestPersistentStorage },
    events,
    clock,
    timeZone: () => 'America/New_York',
  });
  const exercises = createExerciseService({ repository: repo, events, clock });
  return { workouts, exercises };
}

describe('asking the browser to keep our data', () => {
  it('asks once, after the first finished workout only', async () => {
    const ask = vi.fn(async () => 'granted' as const);
    const { workouts } = setup(ask);
    const first = await workouts.startWorkout();
    expect(ask).not.toHaveBeenCalled();
    await workouts.beginWorkout(first.id);
    await workouts.finishWorkout(first.id);
    expect(ask).toHaveBeenCalledTimes(1);
    const second = await workouts.startWorkout();
    await workouts.beginWorkout(second.id);
    await workouts.finishWorkout(second.id);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('does not ask when a workout is discarded', async () => {
    const ask = vi.fn(async () => 'granted' as const);
    const { workouts } = setup(ask);
    const w = await workouts.startWorkout();
    await workouts.discardWorkout(w.id);
    expect(ask).not.toHaveBeenCalled();
  });

  it('still finishes the workout if asking fails', async () => {
    const { workouts } = setup(async () => {
      throw new Error('nope');
    });
    const w = await workouts.startWorkout();
    await workouts.beginWorkout(w.id);
    const done = await workouts.finishWorkout(w.id);
    expect(done.status).toBe('finished');
  });
});

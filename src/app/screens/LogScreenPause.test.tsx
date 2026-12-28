import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { act } from 'preact/test-utils';
import { createCore, type Core } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost, ToastHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { LogScreen } from './LogScreen';

// Made-up data only.
const exercise: Exercise = {
  id: 'a',
  name: 'Bench Press (Barbell)',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

async function setup(): Promise<Core> {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
  const { repo } = createMemoryRepository();
  await repo.putExercise(exercise);
  return createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date(),
  });
}

function mount(core: Core): void {
  render(
    <CoreContext.Provider value={core}>
      <LogScreen />
      <ConfirmHost />
      <ToastHost />
    </CoreContext.Provider>,
  );
}

const elapsed = () => screen.getByLabelText('Elapsed time').textContent;

async function pauseFromMenu(): Promise<void> {
  fireEvent.click(await screen.findByLabelText('Workout menu'));
  fireEvent.click(await screen.findByRole('button', { name: 'Pause workout' }));
}

describe('pausing from the workout header', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('Pause shows Paused 0:00 and Resume, hides Pause, and the clock stops', async () => {
    const core = await setup();
    const w = await core.workouts.startWorkout();
    await core.workouts.beginWorkout(w.id);
    await core.workouts.addExercise(w.id, 'a');
    mount(core);
    await screen.findByLabelText('Elapsed time');

    await pauseFromMenu();
    await screen.findByText('Paused 0:00');
    expect(screen.getByRole('button', { name: 'Resume workout' })).toBeTruthy();
    const frozen = elapsed();

    await act(() => {
      vi.advanceTimersByTime(65_000);
    });
    await screen.findByText('Paused 1:05');
    expect(elapsed()).toBe(frozen);

    fireEvent.click(screen.getByLabelText('Workout menu'));
    expect(screen.queryByRole('button', { name: 'Pause workout' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Discard workout' })).toBeTruthy();
  });

  it('Resume removes the bar and the clock goes on', async () => {
    const core = await setup();
    const w = await core.workouts.startWorkout();
    await core.workouts.beginWorkout(w.id);
    await core.workouts.addExercise(w.id, 'a');
    mount(core);
    await pauseFromMenu();
    await screen.findByText('Paused 0:00');
    fireEvent.click(screen.getByRole('button', { name: 'Resume workout' }));
    await waitFor(() => expect(screen.queryByText(/^Paused /)).toBeNull());
    const before = elapsed();
    await act(() => {
      vi.advanceTimersByTime(10_000);
    });
    await waitFor(() => expect(elapsed()).not.toBe(before));
  });

  it('logging a set ends the pause', async () => {
    const core = await setup();
    const w = await core.workouts.startWorkout();
    await core.workouts.beginWorkout(w.id);
    const we = await core.workouts.addExercise(w.id, 'a');
    mount(core);
    await pauseFromMenu();
    await screen.findByText('Paused 0:00');
    await core.workouts.logSet(we.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
    await waitFor(() => expect(screen.queryByText(/^Paused /)).toBeNull());
  });

  it('is still paused after the screen is closed and opened again', async () => {
    const core = await setup();
    const w = await core.workouts.startWorkout();
    await core.workouts.beginWorkout(w.id);
    await core.workouts.addExercise(w.id, 'a');
    mount(core);
    await pauseFromMenu();
    await screen.findByText('Paused 0:00');
    cleanup();
    mount(core);
    await screen.findByText(/^Paused /);
    expect(screen.getByRole('button', { name: 'Resume workout' })).toBeTruthy();
  });
});

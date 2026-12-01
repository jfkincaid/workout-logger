import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore, type Core } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost, ToastHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { LogScreen } from './LogScreen';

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

async function setup(now: string): Promise<Core> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(now));
  const { repo } = createMemoryRepository();
  await repo.putExercise(exercise);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date(),
  });
  return core;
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

async function logOneSet(core: Core): Promise<void> {
  const w = await core.workouts.startWorkout();
  const we = await core.workouts.addExercise(w.id, 'a');
  await core.workouts.logSet(we.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
}

describe('finish, discard and resume', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('finishes after confirming and shows a summary', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    await screen.findByText('Workout finished: 1 exercise, 1 working set');
    expect(await core.workouts.getActive()).toBeUndefined();
  });

  it('offers to discard an empty workout instead of finishing it', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await core.workouts.startWorkout();
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard empty workout' }));
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
  });

  it('discards from the header menu after confirming', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Workout menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard workout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
  });

  it('keeps a workout open if the confirmation is cancelled', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await core.workouts.getActive()).toBeDefined();
  });

  it('does not ask about a workout that started under 12 hours ago', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    vi.setSystemTime(new Date('2026-12-01T21:00:00Z')); // 11 hours later
    mount(core);
    await screen.findByLabelText('Elapsed time');
    expect(screen.queryByText('Finish this workout or keep going?')).toBeNull();
  });

  it('asks after 12 hours; Finish uses the last set time', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    vi.setSystemTime(new Date('2026-12-02T01:00:00Z')); // 15 hours later
    mount(core);
    const dialog = await screen.findByRole('dialog', {
      name: 'Finish this workout or keep going?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
    const [done] = await core.repository.listWorkouts();
    expect(done?.status).toBe('finished');
    expect(done?.finishedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('keep going leaves the workout open and does not ask again', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    vi.setSystemTime(new Date('2026-12-02T01:00:00Z'));
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Keep going' }));
    expect(screen.queryByRole('dialog', { name: 'Finish this workout or keep going?' })).toBeNull();
    expect(await core.workouts.getActive()).toBeDefined();
  });
});

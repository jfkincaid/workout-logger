import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { LogScreen } from './LogScreen';

const make = (id: string, name: string): Exercise => ({
  id,
  name,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

describe('LogScreen', () => {
  afterEach(cleanup);

  it('starts a workout and adds two exercises in order', async () => {
    const { repo } = createMemoryRepository();
    await repo.putExercise(make('a', 'Bench Press (Barbell)'));
    await repo.putExercise(make('b', 'Lat Pulldown'));
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date('2026-12-01T10:00:00Z'),
    });
    render(
      <CoreContext.Provider value={core}>
        <LogScreen />
      </CoreContext.Provider>,
    );

    fireEvent.click(await screen.findByText('New workout'));
    fireEvent.click(await screen.findByText('Add exercise'));
    fireEvent.click(await screen.findByRole('button', { name: 'Bench Press (Barbell)' }));
    await screen.findByRole('heading', { name: 'Bench Press (Barbell)' });
    fireEvent.click(screen.getByText('Add exercise'));
    fireEvent.click(await screen.findByRole('button', { name: 'Lat Pulldown' }));
    await screen.findByRole('heading', { name: 'Lat Pulldown' });

    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(['Bench Press (Barbell)', 'Lat Pulldown']);
    fireEvent.click(screen.getByRole('button', { name: 'Start workout' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Elapsed time').textContent).toMatch(/\d+:\d\d/),
    );
  });
});

describe('a workout that waits to start', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  async function setup() {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    const { repo } = createMemoryRepository();
    await repo.putExercise(make('a', 'Bench Press (Barbell)'));
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date(),
    });
    const mount = () =>
      render(
        <CoreContext.Provider value={core}>
          <LogScreen />
        </CoreContext.Provider>,
      );
    return { core, mount };
  }

  const startButton = () => screen.queryByRole('button', { name: 'Start workout' });
  const finishButton = () => screen.queryByRole('button', { name: 'Finish workout' });

  it('shows Not started until Start workout is tapped', async () => {
    const { mount } = await setup();
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'New workout' }));
    await screen.findByText('Not started');
    expect(startButton()).toBeTruthy();
    expect(screen.getByText('Or just log your first set')).toBeTruthy();
    expect(finishButton()).toBeNull();
    expect(screen.queryByLabelText('Elapsed time')).toBeNull();

    fireEvent.click(startButton()!);
    await screen.findByRole('button', { name: 'Finish workout' });
    expect(screen.getByLabelText('Elapsed time').textContent).toBe('0:00');
    expect(screen.queryByText('Not started')).toBeNull();
    expect(screen.queryByText('Or just log your first set')).toBeNull();
  });

  it('starts when the first set is logged without tapping Start', async () => {
    const { core, mount } = await setup();
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'New workout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add exercise' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Bench Press (Barbell)' }));
    fireEvent.input(await screen.findByLabelText('Weight'), { target: { value: '100' } });
    fireEvent.input(screen.getByLabelText('Reps'), { target: { value: '5' } });
    vi.setSystemTime(new Date('2026-12-01T10:05:00Z'));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));

    await screen.findByRole('button', { name: 'Finish workout' });
    expect(screen.getByLabelText('Elapsed time')).toBeTruthy();
    const workout = (await core.workouts.getActive())!;
    const [set] = await core.repository.listSets({ workoutId: workout.id });
    expect(workout.startedAt).toBe(set?.createdAt);
    expect(workout.startedAt).toBe('2026-12-01T10:05:00.000Z');
  });

  it('is not asked about after 12 hours', async () => {
    const { core, mount } = await setup();
    await core.workouts.startWorkout();
    vi.setSystemTime(new Date('2026-12-02T01:00:00Z')); // 15 hours later
    mount();
    await screen.findByText('Not started');
    expect(screen.queryByText('Finish this workout or keep going?')).toBeNull();
  });
});

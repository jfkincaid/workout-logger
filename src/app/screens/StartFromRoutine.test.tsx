import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { setProgressText, targetHint } from '../components/ExerciseCard';
import { LogScreen } from './LogScreen';
import { RoutinesScreen } from './RoutinesScreen';

const make = (id: string, name: string): Exercise => ({
  id,
  name,
  equipment: 'other',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

async function setup() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(make('a', 'Bench Press'));
  await repo.putExercise(make('b', 'Row'));
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const routine = await core.routines.create('Push Day');
  await core.routines.addItem(routine.id, 'a');
  await core.routines.addItem(routine.id, 'b');
  const [first] = (await core.routines.get(routine.id))!.items;
  await core.routines.setItemTargets(routine.id, first!.id, { targetSets: 3, targetReps: 8 });
  const view = (ui: preact.ComponentChild) =>
    render(
      <CoreContext.Provider value={core}>
        {ui}
        <ConfirmHost />
      </CoreContext.Provider>,
    );
  return { core, view };
}

describe('target helpers', () => {
  it('formats hints and progress', () => {
    expect(targetHint({ sets: 3, reps: 8 })).toBe('3 × 8');
    expect(targetHint({ sets: 1 })).toBe('1 set');
    expect(targetHint({ reps: 10 })).toBe('10 reps');
    expect(targetHint({})).toBe('');
    expect(targetHint(undefined)).toBe('');
    expect(setProgressText({ sets: 3 }, 1)).toBe('Set 2 of 3');
    expect(setProgressText({ sets: 3 }, 3)).toBe('Target reached');
    expect(setProgressText({}, 0)).toBe('');
  });
});

describe('starting from a routine in the app', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('starts from the Log start screen and shows target and progress', async () => {
    const { core, view } = await setup();
    view(<LogScreen />);
    const list = await screen.findByLabelText('Routines');
    expect(list.classList.contains('routine-list')).toBe(true);
    for (const li of within(list).getAllByRole('listitem')) {
      expect(li.classList.contains('routine-list__item')).toBe(true);
    }
    fireEvent.click(within(list).getByRole('button', { name: 'Open' }));
    const card = await screen.findByLabelText('Bench Press');
    expect(within(card).getByText(/Target 3 × 8 · Set 1 of 3/)).toBeTruthy();
    expect(screen.getByText('Push Day')).toBeTruthy();
    expect(screen.getByLabelText('Row')).toBeTruthy();
    const header = document.querySelector('header');
    expect(header?.classList.contains('workout-header')).toBe(true);
    for (const name of ['Rename workout', 'Workout menu']) {
      expect(within(header as HTMLElement).getByRole('button', { name })).toBeTruthy();
    }
    expect((await core.workouts.getActive())?.routineId).not.toBeNull();
    expect((await core.workouts.getActive())?.notStarted).toBe(true);
  });

  it('offers an archived routine on the Log screen only after it is unarchived', async () => {
    const { core, view } = await setup();
    const other = await core.routines.create('Pull Day');
    await core.routines.archive(other.id);
    view(<LogScreen />);
    const list = await screen.findByLabelText('Routines');
    await within(list).findByText('Push Day');
    expect(within(list).queryByText('Pull Day')).toBeNull();

    await core.routines.unarchive(other.id);
    const name = await within(list).findByText('Pull Day');
    expect(within(name.closest('li')!).getByRole('button', { name: 'Open' })).toBeTruthy();
  });

  it('starts from the Routines tab and goes to the Log tab', async () => {
    const { core, view } = await setup();
    view(<RoutinesScreen />);
    const start = await screen.findByRole('button', { name: 'Open' });
    fireEvent.click(start);
    await waitFor(async () => expect(await core.workouts.getActive()).toBeDefined());
    await waitFor(() => expect(window.location.hash).toBe('#/log'));
    const workout = (await core.workouts.getActive())!;
    expect(workout.notStarted).toBe(true);
    expect(await core.repository.listWorkoutExercises(workout.id)).toHaveLength(2);
  });
});

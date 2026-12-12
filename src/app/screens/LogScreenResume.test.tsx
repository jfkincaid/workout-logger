import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore, type Core } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost, ToastHost } from '../../ui';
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

async function setup(): Promise<Core> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
  const { repo } = createMemoryRepository();
  for (const [id, name] of [
    ['a', 'Bench'],
    ['b', 'Row'],
    ['c', 'Curl'],
    ['d', 'Squat'],
  ] as const) {
    await repo.putExercise(make(id, name));
  }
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

// Messages from earlier tests can still be up (they last 8 seconds); the newest is last.
const resumeButton = async (): Promise<HTMLElement> => {
  await screen.findAllByRole('button', { name: 'Resume' });
  return screen.getAllByRole('button', { name: 'Resume' }).at(-1)!;
};

const notNow = async (): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
};

const set = { kind: 'working' as const, weight: 100, reps: 5, rir: 2 };

async function finishOnScreen(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
  const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
}

/** A routine A, B, C started as a workout, with B logged before A. */
async function routineWorkout(core: Core): Promise<{ workoutId: string; routineId: string }> {
  const routine = await core.routines.create('Push Day');
  for (const id of ['a', 'b', 'c']) await core.routines.addItem(routine.id, id);
  const w = await core.workouts.startWorkout({ routineId: routine.id });
  const rows = (await core.repository.listWorkoutExercises(w.id)).sort((x, y) => x.order - y.order);
  await core.workouts.logSet(rows[1]!.id, set); // B first
  await core.workouts.logSet(rows[0]!.id, set); // then A
  return { workoutId: w.id, routineId: routine.id };
}

describe('resume a finished workout', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('puts the same workout back from the finished message, and a new set can be logged', async () => {
    const core = await setup();
    const w = await core.workouts.startWorkout();
    const we = await core.workouts.addExercise(w.id, 'a');
    await core.workouts.logSet(we.id, set);
    mount(core);
    await finishOnScreen();
    await notNow();
    fireEvent.click(await resumeButton());
    await screen.findByRole('button', { name: 'Finish workout' });
    expect((await core.workouts.getActive())?.id).toBe(w.id);
    expect(screen.queryByText(/Workout finished/)).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Log set' }));
    await waitFor(async () =>
      expect(await core.repository.listSets({ workoutId: w.id })).toHaveLength(2),
    );
  });

  it('asks about the routine only for exercises added, not for order', async () => {
    const core = await setup();
    const { workoutId, routineId } = await routineWorkout(core);
    mount(core);
    await finishOnScreen();
    await notNow();
    await screen.findByText(/Workout finished/);
    expect(screen.queryByText('Save changes to this routine?')).toBeNull();

    fireEvent.click(await resumeButton());
    await screen.findByRole('button', { name: 'Finish workout' });
    await finishOnScreen();
    await notNow();
    await screen.findByText(/Workout finished/);
    expect(screen.queryByText('Save changes to this routine?')).toBeNull();

    fireEvent.click(await resumeButton());
    await screen.findByRole('button', { name: 'Finish workout' });
    const added = await core.workouts.addExercise(workoutId, 'd');
    await core.workouts.logSet(added.id, set);
    await finishOnScreen();
    const sheet = await screen.findByRole('dialog', { name: 'Save changes to this routine?' });
    expect(within(sheet).getByText(/Squat/)).toBeTruthy();
    expect(within(sheet).queryByText(/Bench|Row|Curl/)).toBeNull();
    expect((await core.routines.get(routineId))!.items).toHaveLength(3);
  });

  it('shows the finished message, with Resume, only after the routine question is answered', async () => {
    const core = await setup();
    const { workoutId, routineId } = await routineWorkout(core);
    const extra = await core.workouts.addExercise(workoutId, 'd');
    await core.workouts.logSet(extra.id, set);
    mount(core);
    await finishOnScreen();
    const ask = await screen.findByRole('dialog', { name: 'Save changes to this routine?' });
    expect(screen.queryByRole('dialog', { name: 'How hard was this workout?' })).toBeNull();
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep routine as is' }));
    await notNow();
    await screen.findAllByText(/Workout finished/);
    fireEvent.click(await resumeButton());
    await waitFor(async () => expect((await core.workouts.getActive())?.id).toBe(workoutId));
    expect((await core.routines.get(routineId))!.items).toHaveLength(3);
  });
});

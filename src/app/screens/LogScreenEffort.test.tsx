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

const set = { kind: 'working' as const, weight: 100, reps: 5, rir: 2 };
const SHEET = 'How hard was this workout?';
const ROUTINE = 'Save changes to this routine?';

async function setup(startIso = '2026-12-01T10:00:00Z'): Promise<Core> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(startIso));
  const { repo } = createMemoryRepository();
  for (const [id, name] of [
    ['a', 'Bench'],
    ['b', 'Row'],
  ] as const) {
    await repo.putExercise(make(id, name));
  }
  return createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date(),
  });
}

async function workoutWithSet(core: Core): Promise<string> {
  const w = await core.workouts.startWorkout();
  const we = await core.workouts.addExercise(w.id, 'a');
  await core.workouts.logSet(we.id, set);
  return w.id;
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

async function finishOnScreen(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
  const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
}

const sheet = () => screen.queryByRole('dialog', { name: SHEET });
const finishedMessage = () => screen.queryAllByText(/Workout finished/);
const resumeButton = async (): Promise<HTMLElement> => {
  await screen.findAllByRole('button', { name: 'Resume' });
  return screen.getAllByRole('button', { name: 'Resume' }).at(-1)!;
};

describe('asking how hard the workout was (fix 18e)', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('rate: a tap saves the number, closes the list, then shows the finished message', async () => {
    const core = await setup();
    const id = await workoutWithSet(core);
    mount(core);
    await finishOnScreen();
    await screen.findByRole('dialog', { name: SHEET });
    expect(finishedMessage()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: '7 Very hard' }));
    await screen.findAllByText(/Workout finished/);
    expect(sheet()).toBeNull();
    const saved = await core.repository.getWorkout(id);
    expect(saved?.sessionEffort).toBe(7);
    expect(saved?.sessionEffortAt).toBeDefined();
  });

  it('Not now saves nothing and does not ask again', async () => {
    const core = await setup();
    const id = await workoutWithSet(core);
    mount(core);
    await finishOnScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await screen.findAllByText(/Workout finished/);
    expect(sheet()).toBeNull();
    const saved = await core.repository.getWorkout(id);
    expect(saved?.status).toBe('finished');
    expect('sessionEffort' in saved!).toBe(false);
    expect('sessionEffortAt' in saved!).toBe(false);
  });

  it('comes after the routine question', async () => {
    const core = await setup();
    const routine = await core.routines.create('Push Day');
    await core.routines.addItem(routine.id, 'a');
    const w = await core.workouts.startWorkout({ routineId: routine.id });
    const [we] = await core.repository.listWorkoutExercises(w.id);
    await core.workouts.logSet(we!.id, set);
    await core.workouts.addExercise(w.id, 'b');
    mount(core);
    await finishOnScreen();
    const ask = await screen.findByRole('dialog', { name: ROUTINE });
    expect(sheet()).toBeNull();
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep routine as is' }));
    await screen.findByRole('dialog', { name: SHEET });
    expect(screen.queryByRole('dialog', { name: ROUTINE })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    await screen.findAllByText(/Workout finished/);
  });

  it('is not asked when the setting is off', async () => {
    const core = await setup();
    await core.settings.set('askSessionEffort', false);
    await workoutWithSet(core);
    mount(core);
    await finishOnScreen();
    await screen.findAllByText(/Workout finished/);
    expect(sheet()).toBeNull();
  });

  it('is not asked after the 12-hour dialog Finish', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    const id = await workoutWithSet(core);
    vi.setSystemTime(new Date('2026-12-02T01:00:00Z'));
    mount(core);
    const dialog = await screen.findByRole('dialog', {
      name: 'Finish this workout or keep going?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
    expect((await core.repository.getWorkout(id))?.status).toBe('finished');
    expect(sheet()).toBeNull();
  });

  it('after a resume, asks again with the first answer marked, and Keep or a new number works', async () => {
    const core = await setup();
    const id = await workoutWithSet(core);
    mount(core);
    await finishOnScreen();
    fireEvent.click(await screen.findByRole('button', { name: '7 Very hard' }));
    await waitFor(async () =>
      expect((await core.repository.getWorkout(id))?.sessionEffort).toBe(7),
    );
    const first = (await core.repository.getWorkout(id))!.sessionEffortAt;
    fireEvent.click(await resumeButton());
    await waitFor(async () => expect((await core.workouts.getActive())?.id).toBe(id));

    await finishOnScreen();
    await screen.findByRole('dialog', { name: SHEET });
    expect(screen.getByRole('button', { name: '7 Very hard', pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Keep 7' }));
    await screen.findAllByText(/Workout finished/);
    let saved = await core.repository.getWorkout(id);
    expect(saved?.sessionEffort).toBe(7);
    expect(saved?.sessionEffortAt).toBe(first);

    fireEvent.click(await resumeButton());
    await waitFor(async () => expect((await core.workouts.getActive())?.id).toBe(id));
    vi.setSystemTime(new Date('2026-12-01T10:30:00Z'));
    await finishOnScreen();
    fireEvent.click(await screen.findByRole('button', { name: '8' }));
    await waitFor(async () =>
      expect((await core.repository.getWorkout(id))?.sessionEffort).toBe(8),
    );
    saved = await core.repository.getWorkout(id);
    expect(saved?.sessionEffortAt).not.toBe(first);
  });
});

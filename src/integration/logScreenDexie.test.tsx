import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore, type Core } from '../core';
import type { Exercise } from '../core/model/types';
import { CoreContext } from '../app/coreContext';
import { LogScreen } from '../app/screens/LogScreen';
import { WorkoutLoggerDb } from '../storage/dexie/db';
import { createDexieRepository } from '../storage/dexie/dexieRepository';
import { ConfirmHost, ToastHost } from '../ui';

/** The whole log screen on the real Dexie repository (in-memory fake IndexedDB). */

let dbCount = 0;

function exercise(id: string, name: string): Exercise {
  return {
    id,
    name,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    source: 'custom',
    archived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  };
}

async function setup(): Promise<Core> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T12:00:00Z'));
  const repo = createDexieRepository(new WorkoutLoggerDb(`log-screen-test-${++dbCount}`));
  for (const e of [
    exercise('bench', 'Bench Press'),
    exercise('squat', 'Squat'),
    exercise('row', 'Row'),
  ]) {
    await repo.putExercise(e);
  }
  const core = createCore({
    repository: repo,
    platform: {} as never,
    clock: () => new Date(),
  });
  // A finished earlier workout, for the "Last time" line and the prefill.
  const earlier = await core.workouts.startWorkout();
  const we = await core.workouts.addExercise(earlier.id, 'bench');
  await core.workouts.logSet(we.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
  await core.workouts.finishWorkout(earlier.id);
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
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

const card = (name: string): HTMLElement => screen.getByRole('region', { name });
const names = (): string[] =>
  screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent ?? '');
const setsOf = async (core: Core, exerciseId: string) => {
  const active = await core.workouts.getActive();
  const items = active ? await core.repository.listWorkoutExercises(active.id) : [];
  const item = items.find((i) => i.exerciseId === exerciseId);
  return item ? core.repository.listSets({ workoutExerciseId: item.id }) : [];
};

async function addExercise(name: string, button: 'Add exercise'): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: button }));
  const list = await screen.findByRole('list', { name: 'Exercises' });
  fireEvent.click(await within(list).findByRole('button', { name }));
}

describe('the log screen on the real Dexie repository', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('runs a whole workout: add, log, edit, delete, move, swap, remove, finish', async () => {
    const core = await setup();
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Start empty workout' }));

    await addExercise('Bench Press', 'Add exercise');
    const bench = await screen.findByRole('region', { name: 'Bench Press' });
    expect(await within(bench).findByText('Last time (Nov 26): 185×8 RIR 2')).toBeTruthy();
    await waitFor(() =>
      expect((within(bench).getByLabelText('Weight') as HTMLInputElement).value).toBe('185'),
    );
    expect((within(bench).getByLabelText('Reps') as HTMLInputElement).value).toBe('8');

    // Log with the button: two sets.
    fireEvent.click(within(bench).getByRole('button', { name: 'Log set' }));
    await within(bench).findByRole('button', { name: 'Edit set 1' });
    fireEvent.input(within(bench).getByLabelText('Reps'), { target: { value: '6' } });
    fireEvent.click(within(bench).getByRole('button', { name: 'Log set' }));
    await within(bench).findByRole('button', { name: 'Edit set 2' });
    expect(await setsOf(core, 'bench')).toHaveLength(2);

    // Edit set 2.
    fireEvent.click(within(bench).getByRole('button', { name: 'Edit set 2' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit set' });
    fireEvent.input(within(sheet).getByLabelText('Reps'), { target: { value: '7' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await setsOf(core, 'bench'))[1]?.reps).toBe(7));

    // Delete set 1; the other set is renumbered.
    fireEvent.click(within(bench).getByRole('button', { name: 'Edit set 1' }));
    const sheet2 = await screen.findByRole('dialog', { name: 'Edit set' });
    fireEvent.click(within(sheet2).getByRole('button', { name: 'Delete' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete this set?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Delete' }));
    await waitFor(async () => {
      const left = await setsOf(core, 'bench');
      expect(left.map((s) => [s.order, s.reps])).toEqual([[0, 7]]);
    });

    // A second exercise, moved up; swapping is blocked for the one with sets.
    await addExercise('Squat', 'Add exercise');
    await screen.findByRole('region', { name: 'Squat' });
    expect(names()).toEqual(['Bench Press', 'Squat']);
    fireEvent.click(within(card('Squat')).getByRole('button', { name: 'Exercise menu' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Move up' }));
    await waitFor(() => expect(names()).toEqual(['Squat', 'Bench Press']));

    fireEvent.click(within(card('Bench Press')).getByRole('button', { name: 'Exercise menu' }));
    await screen.findByText("This exercise has sets, so it can't be swapped.");
    expect(screen.queryByRole('button', { name: 'Swap exercise' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Move up' })); // closes the menu
    await waitFor(() => expect(names()).toEqual(['Bench Press', 'Squat']));

    // Swap the empty Squat for Row, then remove Row.
    fireEvent.click(within(card('Squat')).getByRole('button', { name: 'Exercise menu' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Swap exercise' }));
    const list = await screen.findByRole('list', { name: 'Exercises' });
    fireEvent.click(await within(list).findByRole('button', { name: 'Row' }));
    await screen.findByRole('region', { name: 'Row' });
    fireEvent.click(within(card('Row')).getByRole('button', { name: 'Exercise menu' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Row' })).toBeNull());
    expect(names()).toEqual(['Bench Press']);

    // Finish.
    fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }));
    const done = await screen.findByRole('dialog', { name: 'Finish workout?' });
    fireEvent.click(within(done).getByRole('button', { name: 'Finish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await screen.findByText('Workout finished: 1 exercise, 1 working set');
    expect(await core.workouts.getActive()).toBeUndefined();
  });

  it('a 12-hour Finish goes through the workout service at the last set time', async () => {
    const core = await setup();
    const finished: string[] = [];
    core.events.on('workout.finished', (p) => {
      finished.push(p.at);
    });
    const w = await core.workouts.startWorkout();
    const we = await core.workouts.addExercise(w.id, 'squat');
    await core.workouts.logSet(we.id, { kind: 'working', weight: 225, reps: 5, rir: 1 });
    vi.setSystemTime(new Date('2026-12-02T01:00:00Z')); // 15 hours later
    mount(core);
    const dialog = await screen.findByRole('dialog', {
      name: 'Finish this workout or keep going?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
    const saved = await core.repository.getWorkout(w.id);
    expect(saved?.status).toBe('finished');
    expect(saved?.finishedAt).toBe('2026-12-01T10:00:00.000Z');
    expect(finished).toEqual(['2026-12-01T10:00:00.000Z']);
  });
});

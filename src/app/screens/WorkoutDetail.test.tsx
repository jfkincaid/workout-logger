import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore, type Core } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost, ToastHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { hasAppHistory, resetAppHistory } from '../router';
import { WorkoutDetailScreen } from './WorkoutDetailScreen';

const exercise: Exercise = {
  id: 'a',
  name: 'Bench Press (Barbell)',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

/** A finished workout from last week with one 185 × 8 set. */
async function setup(): Promise<{ core: Core; workoutId: string; setId: string }> {
  const { repo } = createMemoryRepository();
  await repo.putExercise(exercise);
  let t = Date.parse('2026-11-23T15:00:00Z');
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date((t += 1000)),
  });
  const w = await core.workouts.startWorkout();
  const we = await core.workouts.addExercise(w.id, 'a');
  const set = await core.workouts.logSet(we.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
  await core.workouts.finishWorkout(w.id);
  t = Date.parse('2026-12-03T12:00:00Z');
  window.location.hash = `#/workout/${w.id}`;
  return { core, workoutId: w.id, setId: set.id };
}

function mount(core: Core): void {
  render(
    <CoreContext.Provider value={core}>
      <WorkoutDetailScreen />
      <ConfirmHost />
      <ToastHost />
    </CoreContext.Provider>,
  );
}

describe('workout detail screen', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('shows the date, duration and sets, read only', async () => {
    const { core } = await setup();
    mount(core);
    await screen.findByText('Bench Press (Barbell)');
    expect(screen.getByText(/Nov 23, 2026/)).toBeTruthy();
    expect(screen.getByText('185 × 8')).toBeTruthy();
    expect(screen.queryByText('Log set')).toBeNull();
    expect(screen.getByText('Edit')).toBeTruthy();
  });

  it("changes a set's weight in edit mode and shows it", async () => {
    const { core, setId } = await setup();
    mount(core);
    fireEvent.click(await screen.findByText('Edit'));
    fireEvent.click(await screen.findByLabelText('Edit set 1'));
    const sheet = await screen.findByText('Edit set');
    const dialog = sheet.closest('[role="dialog"]') ?? document.body;
    fireEvent.input(within(dialog as HTMLElement).getByLabelText('Weight'), {
      target: { value: '190' },
    });
    fireEvent.click(within(dialog as HTMLElement).getByText('Save'));
    await waitFor(async () => {
      const sets = await core.repository.listSets({});
      expect(sets.find((s) => s.id === setId)?.weight).toBe(190);
    });
    fireEvent.click(await screen.findByText('Done'));
    await screen.findByText('190 × 8');
  });

  it('moves the start to the day before', async () => {
    const { core, workoutId } = await setup();
    mount(core);
    fireEvent.click(await screen.findByText('Edit'));
    const start = (await screen.findByLabelText('Start date and time')) as HTMLInputElement;
    const before = (await core.repository.getWorkout(workoutId))!;
    expect(start.value).toMatch(/^2026-11-23T/);
    fireEvent.input(start, { target: { value: start.value.replace('11-23', '11-22') } });
    fireEvent.click(screen.getByText('Save details'));
    await waitFor(async () => {
      expect((await core.repository.getWorkout(workoutId))?.localDate).toBe('2026-11-22');
    });
    const after = (await core.repository.getWorkout(workoutId))!;
    expect(Date.parse(after.finishedAt!) - Date.parse(after.startedAt)).toBe(
      Date.parse(before.finishedAt!) - Date.parse(before.startedAt),
    );
  });

  it('deletes the workout after confirming', async () => {
    const { core, workoutId } = await setup();
    mount(core);
    fireEvent.click(await screen.findByText('Edit'));
    fireEvent.click(await screen.findByText('Delete workout'));
    // The dialog's confirm button has the same words, and comes last.
    await waitFor(() => expect(screen.getAllByText('Delete workout')).toHaveLength(2));
    fireEvent.click(screen.getAllByText('Delete workout').at(-1)!);
    await waitFor(async () => {
      expect(await core.repository.getWorkout(workoutId)).toBeUndefined();
    });
    expect(await core.repository.listSets({})).toHaveLength(0);
  });

  it('goes back to Log when the app opened on this screen', async () => {
    const { core } = await setup();
    resetAppHistory();
    mount(core);
    await screen.findByText('Bench Press (Barbell)');
    fireEvent.click(screen.getByText('Back'));
    expect(window.location.hash).toBe('#/log');
  });

  it('goes back through the browser history when the app has moved between routes', async () => {
    const { core } = await setup();
    window.location.hash = '#/p/history/workouts';
    await waitFor(() => expect(hasAppHistory()).toBe(true));
    window.location.hash = `#/workout/${(await core.repository.listWorkouts({}))[0]!.id}`;
    mount(core);
    await screen.findByText('Bench Press (Barbell)');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    fireEvent.click(screen.getByText('Back'));
    expect(back).toHaveBeenCalledOnce();
    back.mockRestore();
  });

  it('says "No sets logged" for an exercise with no sets', async () => {
    const { core, workoutId } = await setup();
    await core.workouts.addExercise(workoutId, 'a');
    mount(core);
    await screen.findByText('No sets logged');
    expect(screen.getAllByText('185 × 8')).toHaveLength(1);
  });

  it('writes each and each-side sets in words', async () => {
    const { core } = await setup();
    const dumbbell = await core.exercises.createCustom({
      name: 'Row (Dumbbell)',
      equipment: 'dumbbell',
      primaryMuscle: 'back',
      weightMeans: 'each',
      sides: 'unilateral',
    });
    const press = await core.exercises.createCustom({
      name: 'Press (Dumbbell)',
      equipment: 'dumbbell',
      primaryMuscle: 'chest',
      weightMeans: 'each',
    });
    const one = await core.exercises.createCustom({
      name: 'Row (One)',
      equipment: 'dumbbell',
      primaryMuscle: 'back',
      sides: 'unilateral',
    });
    const w = await core.workouts.startWorkout();
    for (const [ex, weight] of [
      [dumbbell, 25],
      [press, 50],
      [one, 60],
    ] as const) {
      const we = await core.workouts.addExercise(w.id, ex.id);
      await core.workouts.logSet(we.id, { kind: 'working', weight, reps: 8, rir: null });
    }
    await core.workouts.finishWorkout(w.id);
    window.location.hash = `#/workout/${w.id}`;
    mount(core);
    await screen.findByText('Row (Dumbbell)');
    expect(screen.getByText('25 each × 8 each side')).toBeTruthy();
    expect(screen.getByText('50 each × 8')).toBeTruthy();
    expect(screen.getByText('60 × 8 each side')).toBeTruthy();
  });

  it('says so when the workout does not exist', async () => {
    const { core } = await setup();
    window.location.hash = '#/workout/nope';
    mount(core);
    await screen.findByText(/was not found/);
  });
});

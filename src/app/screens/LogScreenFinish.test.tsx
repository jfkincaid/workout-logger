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

  it('puts Finish workout last, after Add exercise', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    mount(core);
    await screen.findByRole('button', { name: 'Finish workout' });
    const names = screen
      .getAllByRole('button')
      .map((b) => b.textContent)
      .filter((t) => t === 'Add exercise' || t === 'Finish workout');
    expect(names).toEqual(['Add exercise', 'Finish workout']);
  });

  it('finishes after confirming and shows a summary', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await logOneSet(core);
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await screen.findByText('Workout finished: 1 exercise, 1 working set');
    expect(await core.workouts.getActive()).toBeUndefined();
  });

  it('offers to discard an empty workout instead of finishing it', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await core.workouts.startWorkout();
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Start workout' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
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
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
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

describe('save changes to this routine', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  async function startRoutine(core: Core): Promise<{ routineId: string; workoutId: string }> {
    const routine = await core.routines.create('Push Day');
    await core.routines.addItem(routine.id, 'a');
    const w = await core.workouts.startWorkout({ routineId: routine.id });
    const [we] = await core.repository.listWorkoutExercises(w.id);
    await core.workouts.logSet(we!.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
    await core.workouts.addExercise(w.id, 'b');
    return { routineId: routine.id, workoutId: w.id };
  }

  async function finishThroughUi(): Promise<void> {
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
  }

  it('asks, and keeps the routine when answered No', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await core.repository.putExercise({ ...exercise, id: 'b', name: 'Row (Cable)' });
    const { routineId } = await startRoutine(core);
    mount(core);
    await finishThroughUi();
    const ask = await screen.findByRole('dialog', { name: 'Save changes to this routine?' });
    expect(within(ask).getByText('Added Row (Cable)')).toBeTruthy();
    fireEvent.click(within(ask).getByRole('button', { name: 'Keep routine as is' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Save changes to this routine?' })).toBeNull(),
    );
    expect((await core.routines.get(routineId))!.items).toHaveLength(1);
  });

  it('updates the routine when answered Yes', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await core.repository.putExercise({ ...exercise, id: 'b', name: 'Row (Cable)' });
    const { routineId } = await startRoutine(core);
    mount(core);
    await finishThroughUi();
    const ask = await screen.findByRole('dialog', { name: 'Save changes to this routine?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Save to routine' }));
    await waitFor(async () =>
      expect((await core.routines.get(routineId))!.items.map((i) => i.exerciseId)).toEqual([
        'a',
        'b',
      ]),
    );
  });

  it('does not ask when the exercise list is unchanged', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    const routine = await core.routines.create('Push Day');
    await core.routines.addItem(routine.id, 'a');
    const w = await core.workouts.startWorkout({ routineId: routine.id });
    const [we] = await core.repository.listWorkoutExercises(w.id);
    await core.workouts.logSet(we!.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
    mount(core);
    await finishThroughUi();
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await screen.findAllByText('Workout finished: 1 exercise, 1 working set');
    expect(screen.queryByRole('dialog', { name: 'Save changes to this routine?' })).toBeNull();
  });

  it('does not ask when the routine was archived meanwhile', async () => {
    const core = await setup('2026-12-01T10:00:00Z');
    await core.repository.putExercise({ ...exercise, id: 'b', name: 'Row (Cable)' });
    const { routineId } = await startRoutine(core);
    await core.routines.archive(routineId);
    mount(core);
    await finishThroughUi();
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await screen.findAllByText(/Workout finished/);
    expect(screen.queryByRole('dialog', { name: 'Save changes to this routine?' })).toBeNull();
  });
});

describe('exercises are saved in the order done', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  async function setupThree(): Promise<{ core: Core; routineId: string; workoutId: string }> {
    const core = await setup('2026-12-01T10:00:00Z');
    await core.repository.putExercise({ ...exercise, id: 'b', name: 'Row (Cable)' });
    await core.repository.putExercise({ ...exercise, id: 'c', name: 'Curl (Dumbbell)' });
    await core.repository.putExercise({ ...exercise, id: 'd', name: 'Squat (Barbell)' });
    const routine = await core.routines.create('Push Day');
    for (const id of ['a', 'b', 'c']) await core.routines.addItem(routine.id, id);
    const w = await core.workouts.startWorkout({ routineId: routine.id });
    return { core, routineId: routine.id, workoutId: w.id };
  }

  const rowFor = async (core: Core, workoutId: string, exerciseId: string) =>
    (await core.repository.listWorkoutExercises(workoutId)).find(
      (r) => r.exerciseId === exerciseId,
    )!;

  async function logOn(core: Core, workoutId: string, exerciseIds: string[]): Promise<void> {
    for (const id of exerciseIds) {
      vi.advanceTimersByTime(1000);
      const row = await rowFor(core, workoutId, id);
      await core.workouts.logSet(row.id, { kind: 'working', weight: 100, reps: 5, rir: null });
    }
  }

  const savedOrder = async (core: Core, workoutId: string) =>
    (await core.repository.listWorkoutExercises(workoutId))
      .sort((x, y) => x.order - y.order)
      .map((r) => r.exerciseId);

  async function finishUi(): Promise<void> {
    fireEvent.click(await screen.findByRole('button', { name: 'Finish workout' }));
    const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
  }

  const question = () => screen.queryByRole('dialog', { name: 'Save changes to this routine?' });

  it('an order forced by equipment saves C, A, B and asks nothing', async () => {
    const { core, workoutId } = await setupThree();
    await logOn(core, workoutId, ['c', 'a', 'b']);
    mount(core);
    await finishUi();
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
    expect(question()).toBeNull();
    expect(await savedOrder(core, workoutId)).toEqual(['c', 'a', 'b']);
  });

  it('a deliberate move asks, and Save gives the routine the planned order', async () => {
    const { core, routineId, workoutId } = await setupThree();
    const c = await rowFor(core, workoutId, 'c');
    await core.workouts.moveExercise(c.id, 'up');
    await core.workouts.moveExercise(c.id, 'up');
    await logOn(core, workoutId, ['a', 'b', 'c']);
    mount(core);
    await finishUi();
    const ask = await screen.findByRole('dialog', { name: 'Save changes to this routine?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Save to routine' }));
    await waitFor(async () =>
      expect((await core.routines.get(routineId))!.items.map((i) => i.exerciseId)).toEqual([
        'c',
        'a',
        'b',
      ]),
    );
    expect(await savedOrder(core, workoutId)).toEqual(['a', 'b', 'c']);
  });

  it('an added exercise asks, and Save puts it last in the routine', async () => {
    const { core, routineId, workoutId } = await setupThree();
    await core.workouts.addExercise(workoutId, 'd');
    await logOn(core, workoutId, ['d', 'a', 'b', 'c']);
    mount(core);
    await finishUi();
    const ask = await screen.findByRole('dialog', { name: 'Save changes to this routine?' });
    fireEvent.click(within(ask).getByRole('button', { name: 'Save to routine' }));
    await waitFor(async () =>
      expect((await core.routines.get(routineId))!.items.map((i) => i.exerciseId)).toEqual([
        'a',
        'b',
        'c',
        'd',
      ]),
    );
  });

  it('an exercise with no sets goes last and does not ask', async () => {
    const { core, workoutId } = await setupThree();
    await logOn(core, workoutId, ['c', 'b']);
    mount(core);
    await finishUi();
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
    expect(question()).toBeNull();
    expect(await savedOrder(core, workoutId)).toEqual(['c', 'b', 'a']);
  });

  it('the 12-hour path saves the order done and asks nothing', async () => {
    const { core, workoutId } = await setupThree();
    await logOn(core, workoutId, ['c', 'a']);
    vi.setSystemTime(new Date('2026-12-02T08:00:00Z'));
    mount(core);
    const dialog = await screen.findByRole('dialog', {
      name: 'Finish this workout or keep going?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    await waitFor(async () => expect(await core.workouts.getActive()).toBeUndefined());
    expect(question()).toBeNull();
    expect(await savedOrder(core, workoutId)).toEqual(['c', 'a', 'b']);
  });
});

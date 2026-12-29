import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore, type Core } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost, ToastHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { createExtensionPoints, PluginHostContext } from '../../plugin-host/extensionPoints';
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

  it('rates the workout from the Effort row, changes it and clears it', async () => {
    const { core, workoutId } = await setup();
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Effort, not rated' }));
    fireEvent.click(await screen.findByRole('button', { name: '7 Very hard' }));
    const row = await screen.findByRole('button', { name: 'Effort, 7 Very hard' });
    expect(row.textContent).toContain('7 · Very hard');
    expect((await core.repository.getWorkout(workoutId))?.sessionEffort).toBe(7);

    fireEvent.click(row);
    fireEvent.click(await screen.findByRole('button', { name: '6' }));
    expect((await screen.findByRole('button', { name: 'Effort, 6' })).textContent).toContain('6');

    fireEvent.click(screen.getByRole('button', { name: 'Effort, 6' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Clear rating' }));
    await screen.findByRole('button', { name: 'Effort, not rated' });
    expect((await core.repository.getWorkout(workoutId))?.sessionEffort).toBeUndefined();
  });

  it('Cancel leaves the rating as it was, and the row also shows in edit mode', async () => {
    const { core, workoutId } = await setup();
    await core.workouts.editWorkout(workoutId, { sessionEffort: 4 });
    mount(core);
    fireEvent.click(await screen.findByText('Edit'));
    fireEvent.click(await screen.findByRole('button', { name: 'Effort, 4 Somewhat hard' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await screen.findByRole('button', { name: 'Effort, 4 Somewhat hard' });
    expect((await core.repository.getWorkout(workoutId))?.sessionEffort).toBe(4);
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

  it("shows an exercise's note in view mode, and changes it through the card menu in edit mode", async () => {
    const { core, workoutId } = await setup();
    const [we] = await core.repository.listWorkoutExercises(workoutId);
    await core.workouts.setExerciseNote(we!.id, 'Seat at 4');
    const edited = vi.fn();
    core.events.on('workout.edited', edited);
    mount(core);
    await screen.findByText('Seat at 4');
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.click(await screen.findByRole('button', { name: 'Exercise menu' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit note' }));
    const box = (await screen.findByLabelText('Note')) as HTMLTextAreaElement;
    expect(box.value).toBe('Seat at 4');
    fireEvent.input(box, { target: { value: 'Seat at 5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect((await core.repository.listWorkoutExercises(workoutId))[0]!.notes).toBe('Seat at 5');
    });
    expect(edited).toHaveBeenCalled();
    fireEvent.click(await screen.findByText('Done'));
    await screen.findByText('Seat at 5');
  });

  it('stops the Workout notes box at 2,000 characters', async () => {
    const { core } = await setup();
    mount(core);
    fireEvent.click(await screen.findByText('Edit'));
    const box = await screen.findByLabelText('Workout notes');
    expect(box.getAttribute('maxlength')).toBe('2000');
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

  describe('cardio', () => {
    /** The finished workout of `setup`, with a bike and two intervals added to it. */
    async function withBike(): Promise<{ core: Core; bikeRow: string }> {
      const { core, workoutId } = await setup();
      await core.repository.putExercise({
        ...exercise,
        id: 'bike',
        name: 'Bike (Stationary)',
        equipment: 'machine',
        primaryMuscle: 'full_body',
        type: 'cardio',
        cardioSettings: ['level'],
      });
      const we = await core.workouts.addExercise(workoutId, 'bike');
      for (const seconds of [60, 120]) {
        await core.workouts.logPiece(we.id, {
          seconds,
          distance: null,
          speed: null,
          incline: null,
          level: null,
          effort: 3,
        });
      }
      return { core, bikeRow: we.id };
    }

    const bike = (): HTMLElement => screen.getByRole('region', { name: 'Bike (Stationary)' });

    it('shows the pieces and total and no set rows, and leaves strength as it was', async () => {
      const { core } = await withBike();
      mount(core);
      await screen.findByText('Total 3:00');
      expect(within(bike()).getByText('1:00 · effort 3')).toBeTruthy();
      expect(within(bike()).queryByRole('list', { name: 'Sets' })).toBeNull();
      expect(within(bike()).queryByText('No sets logged')).toBeNull();
      expect(within(bike()).queryByRole('button')).toBeNull();
      const bench = screen.getByRole('region', { name: exercise.name });
      expect(within(bench).getByText('185 × 8')).toBeTruthy();
    });

    it('edits a piece and adds an interval in edit mode', async () => {
      const { core, bikeRow } = await withBike();
      const editPiece = vi.spyOn(core.workouts, 'editPiece');
      const logPiece = vi.spyOn(core.workouts, 'logPiece');
      mount(core);
      fireEvent.click(await screen.findByText('Edit'));
      fireEvent.click(await screen.findByRole('button', { name: 'Interval 2, 2:00, effort 3' }));
      const dialog = screen.getByRole('dialog');
      fireEvent.input(within(dialog).getByLabelText('Min'), { target: { value: '3' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      await screen.findByText('Total 4:00');
      expect(editPiece).toHaveBeenCalledWith(bikeRow, expect.any(String), { seconds: 180 });

      fireEvent.click(within(bike()).getByRole('button', { name: 'Add interval' }));
      fireEvent.click(await within(bike()).findByRole('button', { name: 'Log' }));
      await screen.findByRole('button', { name: /^Interval 3, / });
      expect(logPiece).toHaveBeenCalledWith(bikeRow, expect.objectContaining({ effort: 3 }));

      fireEvent.click(screen.getByText('Done'));
      // The new interval started from the one before it: 1:00 + 3:00 + 3:00.
      await screen.findByText('Total 7:00');
      expect(within(bike()).getAllByText('3:00 · effort 3')).toHaveLength(2);
    });
  });

  it('says so when the workout does not exist', async () => {
    const { core } = await setup();
    window.location.hash = '#/workout/nope';
    mount(core);
    await screen.findByText(/was not found/);
  });

  describe('summary slot', () => {
    function mountWithSlot(core: Core): void {
      const extensions = createExtensionPoints();
      extensions.contexts.set('t', {} as never);
      extensions.slots.add('t', {
        slot: 'workoutDetail.summary',
        order: 0,
        component: () => <p>Summary card</p>,
      });
      render(
        <PluginHostContext.Provider value={{ extensions, statuses: [] }}>
          <CoreContext.Provider value={core}>
            <WorkoutDetailScreen />
          </CoreContext.Provider>
        </PluginHostContext.Provider>,
      );
    }

    it('shows for a finished workout, hides while editing and comes back on Done', async () => {
      const { core } = await setup();
      mountWithSlot(core);
      await screen.findByText('Summary card');
      fireEvent.click(screen.getByText('Edit'));
      await waitFor(() => expect(screen.queryByText('Summary card')).toBeNull());
      fireEvent.click(screen.getByText('Done'));
      await screen.findByText('Summary card');
    });

    it('does not show for a workout still in progress', async () => {
      const { core } = await setup();
      const running = await core.workouts.startWorkout();
      window.location.hash = `#/workout/${running.id}`;
      mountWithSlot(core);
      await screen.findByText(/still in progress/);
      expect(screen.queryByText('Summary card')).toBeNull();
    });
  });
});

describe('Resume workout on the detail screen', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.location.hash = '';
  });

  /** A workout finished `hoursAgo` hours before the fake "now" (2026-12-03 12:00 UTC). */
  async function finishedAgo(hoursAgo: number): Promise<{ core: Core; workoutId: string }> {
    const now = Date.parse('2026-12-03T12:00:00Z');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now - hoursAgo * 3_600_000 - 60_000));
    const { repo } = createMemoryRepository();
    await repo.putExercise(exercise);
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date(),
    });
    const w = await core.workouts.startWorkout();
    const we = await core.workouts.addExercise(w.id, 'a');
    await core.workouts.logSet(we.id, { kind: 'working', weight: 185, reps: 8, rir: 2 });
    vi.setSystemTime(new Date(now - hoursAgo * 3_600_000));
    await core.workouts.finishWorkout(w.id);
    vi.setSystemTime(new Date(now));
    window.location.hash = `#/workout/${w.id}`;
    return { core, workoutId: w.id };
  }

  it('shows for a workout finished an hour ago, and opens the Log tab on it when tapped', async () => {
    const { core, workoutId } = await finishedAgo(1);
    mount(core);
    fireEvent.click(await screen.findByRole('button', { name: 'Resume workout' }));
    await waitFor(async () => expect((await core.workouts.getActive())?.id).toBe(workoutId));
    expect(window.location.hash).toBe('#/log');
  });

  it('does not show for a workout finished 13 hours ago', async () => {
    const { core } = await finishedAgo(13);
    mount(core);
    await screen.findByText('Bench Press (Barbell)');
    expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull();
  });

  it('does not show while another workout is in progress', async () => {
    const { core } = await finishedAgo(1);
    await core.workouts.startWorkout();
    mount(core);
    await screen.findByText('Bench Press (Barbell)');
    expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull();
  });
});

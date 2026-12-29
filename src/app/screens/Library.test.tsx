import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { createExtensionPoints, PluginHostContext } from '../../plugin-host/extensionPoints';
import { ConfirmHost } from '../../ui';
import { ExercisePicker } from '../components/ExercisePicker';
import { CoreContext } from '../coreContext';
import { ExerciseEditScreen } from './ExerciseEditScreen';
import { LibraryScreen } from './LibraryScreen';
import { RoutineEditScreen } from './RoutineEditScreen';
import { WorkoutDetailScreen } from './WorkoutDetailScreen';

const make = (id: string, name: string, source: Exercise['source'] = 'custom'): Exercise => ({
  id,
  name,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source,
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

async function setup() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(make('a', 'Bench Press (Barbell)', 'builtin'));
  await repo.putExercise(make('b', 'My Curl'));
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const view = (ui: preact.ComponentChild) =>
    render(
      <CoreContext.Provider value={core}>
        {ui}
        <ConfirmHost />
      </CoreContext.Provider>,
    );
  return { core, view };
}

describe('Library and exercise screens', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('lists custom and built-in sections and hides archived until asked', async () => {
    const { core, view } = await setup();
    await core.exercises.archive('b');
    view(<LibraryScreen />);
    await screen.findByText('Bench Press (Barbell)');
    expect(screen.queryByText(/My Curl/)).toBeNull();
    fireEvent.click(screen.getByLabelText('Archived'));
    await screen.findByText('My Curl (archived)');
    expect(screen.getByRole('region', { name: 'Built-in' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Custom' })).toBeTruthy();
  });

  it('creates a custom exercise with Each side and One side at a time, greying out Create for a duplicate name', async () => {
    const { core, view } = await setup();
    window.location.hash = '#/library/new';
    view(<ExerciseEditScreen />);
    const name = await screen.findByLabelText('Name');
    fireEvent.input(name, { target: { value: 'my curl' } });
    await screen.findByText('You already have an exercise with this name.');
    expect(
      (screen.getByRole('button', { name: 'Create exercise' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.input(name, { target: { value: 'Split Squat (Dumbbell)' } });
    expect(screen.queryByText('You already have an exercise with this name.')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Create exercise' }) as HTMLButtonElement).disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Each side' }));
    fireEvent.click(screen.getByRole('button', { name: 'One side at a time' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create exercise' }));
    await waitFor(async () => {
      const saved = (await core.exercises.list()).find((e) => e.name === 'Split Squat (Dumbbell)');
      expect(saved).toMatchObject({ source: 'custom', weightMeans: 'each', sides: 'unilateral' });
    });
  });

  it('stops the exercise Notes box at 2,000 characters', async () => {
    const { view } = await setup();
    window.location.hash = '#/library/new';
    view(<ExerciseEditScreen />);
    const box = await screen.findByLabelText('Notes');
    expect(box.getAttribute('maxlength')).toBe('2000');
  });

  it('capitalizes a new custom name and shows the saved name after an edit', async () => {
    const { core, view } = await setup();
    window.location.hash = '#/library/new';
    const first = view(<ExerciseEditScreen />);
    fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'cable curl' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create exercise' }));
    let id = '';
    await waitFor(async () => {
      const made = (await core.exercises.list()).find((e) => e.name === 'Cable Curl');
      expect(made).toBeTruthy();
      id = made?.id ?? '';
    });
    first.unmount();
    window.location.hash = `#/library/${id}`;
    view(<ExerciseEditScreen />);
    const field = (await screen.findByLabelText('Name')) as HTMLInputElement;
    fireEvent.input(field, { target: { value: 'cable curl two' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(field.value).toBe('Cable Curl Two'));
    expect(screen.getByRole('heading', { name: 'Cable Curl Two' })).toBeTruthy();
  });

  it('edits a custom exercise and returning to the defaults removes the stored fields', async () => {
    const { core, view } = await setup();
    await core.exercises.editCustom('b', { weightMeans: 'each', sides: 'unilateral' });
    window.location.hash = '#/library/b';
    view(<ExerciseEditScreen />);
    fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Cable Curl' } });
    fireEvent.click(screen.getByRole('button', { name: 'Total' }));
    fireEvent.click(screen.getByRole('button', { name: 'Both sides together' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await core.exercises.get('b'))?.name).toBe('Cable Curl'));
    const saved = await core.exercises.get('b');
    expect(saved).not.toHaveProperty('weightMeans');
    expect(saved).not.toHaveProperty('sides');
  });

  it('creates a cardio exercise with its settings and shows its type as plain text', async () => {
    const { core, view } = await setup();
    window.location.hash = '#/library/new';
    const first = view(<ExerciseEditScreen />);
    fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Arc Trainer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cardio' }));
    expect(screen.queryByRole('button', { name: 'Each side' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'One side at a time' })).toBeNull();
    expect(screen.getByText(/^Pick the ones your machine shows/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Incline (%)'));
    fireEvent.click(screen.getByLabelText('Speed (mph)'));
    fireEvent.click(screen.getByRole('button', { name: 'Create exercise' }));
    let id = '';
    await waitFor(async () => {
      const saved = (await core.exercises.list()).find((e) => e.name === 'Arc Trainer');
      expect(saved).toMatchObject({ type: 'cardio', cardioSettings: ['speed', 'incline'] });
      id = saved?.id ?? '';
    });
    first.unmount();
    window.location.hash = `#/library/${id}`;
    view(<ExerciseEditScreen />);
    await screen.findByText('Type: Cardio');
    expect(screen.queryByRole('button', { name: 'Strength' })).toBeNull();
    fireEvent.click(screen.getByLabelText('Speed (mph)'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () =>
      expect((await core.exercises.get(id))?.cardioSettings).toEqual(['incline']),
    );
  });

  it('shows a built-in cardio exercise with what it logs', async () => {
    const { core, view } = await setup();
    const bench = (await core.exercises.get('a'))!;
    await core.repository.putExercise({
      ...bench,
      type: 'cardio',
      cardioSettings: ['speed', 'incline'],
    });
    window.location.hash = '#/library/a';
    view(<ExerciseEditScreen />);
    await screen.findByText('Logs speed and incline');
    expect(screen.getByText('Cardio')).toBeTruthy();
  });

  it('filters the Library by type and menus, Cardio clearing the muscle filter', async () => {
    const { core, view } = await setup();
    await core.exercises.createCustom({
      name: 'Boxing',
      equipment: 'other',
      primaryMuscle: 'chest',
      type: 'cardio',
    });
    view(<LibraryScreen />);
    await screen.findByText('Boxing');
    fireEvent.click(screen.getByRole('button', { name: 'Muscle: any' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chest' }));
    expect(screen.getByRole('button', { name: 'Muscle: Chest' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cardio' }));
    await waitFor(() => expect(screen.queryByText('My Curl')).toBeNull());
    expect(screen.getByText('Boxing')).toBeTruthy();
    expect(screen.getByText('1 exercise')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Muscle:/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Strength' }));
    await screen.findByText('My Curl');
    expect(screen.queryByText('Boxing')).toBeNull();
    expect(screen.getByRole('button', { name: 'Muscle: any' })).toBeTruthy();
  });

  it('changes the help text with the selected option', async () => {
    const { view } = await setup();
    window.location.hash = '#/library/new';
    view(<ExerciseEditScreen />);
    await screen.findByText(/^Total: the weight you enter/);
    fireEvent.click(screen.getByRole('button', { name: 'Each side' }));
    expect(screen.queryByText(/^Total: the weight you enter/)).toBeNull();
    expect(screen.getByText(/^Each side: one dumbbell/)).toBeTruthy();
    expect(screen.getByText(/^Both sides together: both arms/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'One side at a time' }));
    expect(screen.getByText('Reps count per side.')).toBeTruthy();
    expect(screen.queryByText(/^Both sides together: both arms/)).toBeNull();
  });

  it('shows built-ins read-only with their loading choices', async () => {
    const { core, view } = await setup();
    const bench = (await core.exercises.get('a'))!;
    await core.repository.putExercise({ ...bench, weightMeans: 'each', sides: 'unilateral' });
    window.location.hash = '#/library/a';
    view(<ExerciseEditScreen />);
    await screen.findByText('Weight: each side');
    expect(screen.getByText('One side at a time')).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
  });

  it('shows the past-sets line only when the exercise has sets', async () => {
    const { core, view } = await setup();
    window.location.hash = '#/library/b';
    view(<ExerciseEditScreen />);
    await screen.findByLabelText('Name');
    expect(screen.queryByText("This changes how this exercise's past sets read.")).toBeNull();
    cleanup();
    const w = await core.workouts.startWorkout();
    const we = await core.workouts.addExercise(w.id, 'b');
    await core.workouts.logSet(we.id, { kind: 'working', weight: 30, reps: 10, rir: null });
    view(<ExerciseEditScreen />);
    await screen.findByText("This changes how this exercise's past sets read.");
  });

  it('archives after confirming: leaves the picker, stays in history and routines', async () => {
    const { core, view } = await setup();
    const w = await core.workouts.startWorkout();
    const we = await core.workouts.addExercise(w.id, 'b');
    await core.workouts.logSet(we.id, { kind: 'working', weight: 30, reps: 10, rir: null });
    await core.workouts.finishWorkout(w.id);
    const routine = await core.routines.create('Arms');
    await core.routines.addItem(routine.id, 'b');

    window.location.hash = '#/library/b';
    view(<ExerciseEditScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Archive' })).at(-1)!);
    await waitFor(async () => expect((await core.exercises.get('b'))?.archived).toBe(true));
    cleanup();

    view(<ExercisePicker open onClose={() => undefined} onPick={() => undefined} />);
    await screen.findByText('Bench Press (Barbell)');
    expect(screen.queryByText('My Curl')).toBeNull();
    cleanup();

    window.location.hash = `#/workout/${w.id}`;
    view(<WorkoutDetailScreen />);
    await screen.findByText('My Curl');
    cleanup();

    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    const list = await screen.findByLabelText('Exercises in this routine');
    expect(within(list).getByText('My Curl (archived)')).toBeTruthy();
  });

  it('shows the History link when the History plugin has its exercise screen', async () => {
    const { core } = await setup();
    const extensions = createExtensionPoints();
    window.location.hash = '#/library/a';
    const { rerender } = render(
      <CoreContext.Provider value={core}>
        <PluginHostContext.Provider value={{ extensions, statuses: [] }}>
          <ExerciseEditScreen />
        </PluginHostContext.Provider>
      </CoreContext.Provider>,
    );
    await screen.findByRole('heading', { name: 'Bench Press (Barbell)' });
    expect(screen.queryByRole('link', { name: 'History' })).toBeNull();
    extensions.screens.add('history', {
      id: 'exercise',
      title: 'Exercise history',
      pathParams: ['exerciseId'],
      component: () => null,
    });
    rerender(
      <CoreContext.Provider value={core}>
        <PluginHostContext.Provider value={{ extensions, statuses: [] }}>
          <ExerciseEditScreen />
        </PluginHostContext.Provider>
      </CoreContext.Provider>,
    );
    const link = await screen.findByRole('link', { name: 'History' });
    expect(link.getAttribute('href')).toBe('#/p/history/exercise/a');
  });

  it('keeps Save enabled when an exercise keeps its own name', async () => {
    const { view } = await setup();
    window.location.hash = '#/library/b';
    view(<ExerciseEditScreen />);
    await screen.findByLabelText('Name');
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it('offers Create custom exercise at the bottom of the picker', async () => {
    const { view } = await setup();
    view(<ExercisePicker open onClose={() => undefined} onPick={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create custom exercise' }));
    expect(window.location.hash).toBe('#/library/new');
  });
});

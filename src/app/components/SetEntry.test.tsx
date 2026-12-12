import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Core } from '../../core';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { ExerciseCard } from './ExerciseCard';
import { SetEntryRow } from './SetEntryRow';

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

async function setup(ex: Exercise = exercise): Promise<{ core: Core; item: WorkoutExercise }> {
  const { repo } = createMemoryRepository();
  await repo.putExercise(ex);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const workout = await core.workouts.startWorkout();
  const item = await core.workouts.addExercise(workout.id, ex.id);
  render(
    <CoreContext.Provider value={core}>
      <ExerciseCard item={item} exercise={ex} />
    </CoreContext.Provider>,
  );
  return { core, item };
}

const type = (label: string, value: string): void => {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
};

describe('set entry', () => {
  afterEach(cleanup);

  it('logs a set and shows it in the list', async () => {
    const { core, item } = await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '185');
    type('Reps', '8');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    const list = await screen.findByRole('list', { name: 'Logged sets' });
    expect(within(list).getByText('185 × 8')).toBeTruthy();
    expect(within(list).getByText('RIR 2')).toBeTruthy();
    const saved = await core.repository.listSets({ workoutExerciseId: item.id });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ weight: 185, reps: 8, rir: 2, kind: 'working' });
  });

  it('shows W for a warm-up set and saves no RIR', async () => {
    const { core, item } = await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '95');
    type('Reps', '10');
    fireEvent.click(screen.getByRole('button', { name: 'Warm-up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    const list = await screen.findByRole('list', { name: 'Logged sets' });
    expect(within(list).getByText('W')).toBeTruthy();
    const saved = await core.repository.listSets({ workoutExerciseId: item.id });
    expect(saved[0]).toMatchObject({ kind: 'warmup', rir: null });
  });

  it('saves null when RIR is – ', async () => {
    const { core, item } = await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '135');
    type('Reps', '5');
    fireEvent.click(screen.getByRole('button', { name: '–' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    await screen.findByRole('list', { name: 'Logged sets' });
    const saved = await core.repository.listSets({ workoutExerciseId: item.id });
    expect(saved[0]?.rir).toBeNull();
  });

  it('prefills the next set from the last one', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '185');
    type('Reps', '8');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    await screen.findByRole('list', { name: 'Logged sets' });
    await waitFor(() => {
      expect((screen.getByLabelText('Weight') as HTMLInputElement).value).toBe('185');
      expect((screen.getByLabelText('Reps') as HTMLInputElement).value).toBe('8');
    });
    expect(screen.getByRole('button', { name: '2' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('steps weight by the weight step setting', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log set' });
    fireEvent.click(screen.getByRole('button', { name: 'Increase Weight' }));
    expect((screen.getByLabelText('Weight') as HTMLInputElement).value).toBe('5');
  });

  it('saves one set when Log set is tapped twice before the write ends', async () => {
    const { core, item } = await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '100');
    type('Reps', '5');
    const button = screen.getByRole('button', { name: 'Log set' });
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByRole('list', { name: 'Logged sets' });
    const saved = await core.repository.listSets({ workoutExerciseId: item.id });
    expect(saved).toHaveLength(1);
  });

  it('enables Log set again after a failed save', async () => {
    const { core } = await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '100');
    type('Reps', '5');
    const spy = vi.spyOn(core.workouts, 'logSet').mockRejectedValueOnce(new Error('nope'));
    const button = screen.getByRole('button', { name: 'Log set' }) as HTMLButtonElement;
    fireEvent.click(button);
    expect(button.disabled).toBe(true);
    await waitFor(() => expect(button.disabled).toBe(false));
    spy.mockRestore();
  });

  it('reads a working set as one row of text', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '95');
    type('Reps', '10');
    fireEvent.click(screen.getByRole('button', { name: 'Warm-up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    const first = await screen.findByRole('button', { name: 'Edit set 1' });
    expect(first.textContent?.replace(/\s+/g, ' ').trim()).toBe('1 W 95 × 10');
    // The entry row starts afresh after a set is logged: warm-up goes back off.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Warm-up' }).getAttribute('aria-pressed')).toBe(
        'false',
      );
    });
    type('Weight', '185');
    type('Reps', '8');
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    const second = await screen.findByRole('button', { name: 'Edit set 2' });
    expect(second.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 185 × 8 RIR 2');
  });

  it('shows visible labels above the entry controls', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log set' });
    expect(screen.getByText('Weight (lb)')).toBeTruthy();
    expect(screen.getByText('Reps')).toBeTruthy();
    expect(screen.getByText('RIR')).toBeTruthy();
  });

  it('keeps seven RIR chips, 0 to 5 and –, in one chips row', async () => {
    await setup();
    const group = await screen.findByRole('group', { name: 'Reps in reserve' });
    expect(group.classList.contains('set-entry__chips')).toBe(true);
    const labels = within(group)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(labels).toEqual(['0', '1', '2', '3', '4', '5', '–']);
  });

  it('says each on the weight label for an each exercise, and each side on the reps label', async () => {
    await setup({ ...exercise, weightMeans: 'each' });
    await screen.findByRole('button', { name: 'Log set' });
    expect(screen.getByText('Weight (lb each)')).toBeTruthy();
    expect(screen.getByText('Reps')).toBeTruthy();
    expect(screen.getByLabelText('Weight')).toBeTruthy();
    cleanup();
    await setup({ ...exercise, sides: 'unilateral' });
    await screen.findByRole('button', { name: 'Log set' });
    expect(screen.getByText('Weight (lb)')).toBeTruthy();
    expect(screen.getByText('Reps (each side)')).toBeTruthy();
    expect(screen.getByLabelText('Reps')).toBeTruthy();
  });

  it('uses the same words in the set edit sheet', async () => {
    await setup({ ...exercise, weightMeans: 'each', sides: 'unilateral' });
    await screen.findByRole('button', { name: 'Log set' });
    type('Weight', '50');
    type('Reps', '8');
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    await screen.findByRole('list', { name: 'Logged sets' });
    fireEvent.click(screen.getByLabelText('Edit set 1'));
    const dialog = (await screen.findByText('Edit set')).closest('[role="dialog"]') as HTMLElement;
    expect(within(dialog).getByText('Weight (lb each)')).toBeTruthy();
    expect(within(dialog).getByText('Reps (each side)')).toBeTruthy();
  });

  it('adds no buttons or chips for each-side exercises', async () => {
    await setup();
    const count = (await screen.findAllByRole('button')).length;
    cleanup();
    await setup({ ...exercise, weightMeans: 'each', sides: 'unilateral' });
    expect((await screen.findAllByRole('button')).length).toBe(count);
  });

  it('starts with the Warm-up chip on when the prefill says so, and saves a warm-up', () => {
    const onLog = vi.fn();
    render(
      <SetEntryRow
        weightStep={5}
        prefill={{ weight: 95, reps: 10, rir: null, warmup: true }}
        onLog={onLog}
      />,
    );
    expect(screen.getByRole('button', { name: 'Warm-up' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Log set' }));
    expect(onLog).toHaveBeenCalledWith({ weight: 95, reps: 10, rir: null, kind: 'warmup' });
  });
});

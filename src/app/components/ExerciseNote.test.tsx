import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Core } from '../../core';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { ExerciseCard } from './ExerciseCard';

const press: Exercise = {
  id: 'a',
  name: 'Leg Press',
  equipment: 'machine',
  primaryMuscle: 'quads',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

async function setup(): Promise<{ core: Core; we: WorkoutExercise }> {
  const { repo } = createMemoryRepository();
  await repo.putExercise(press);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const workout = await core.workouts.startWorkout();
  const we = await core.workouts.addExercise(workout.id, press.id);
  render(
    <CoreContext.Provider value={core}>
      <ExerciseCard item={we} exercise={press} />
    </CoreContext.Provider>,
  );
  await screen.findByRole('button', { name: 'Log set' });
  return { core, we };
}

const click = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const saved = async (core: Core, we: WorkoutExercise): Promise<string | undefined> =>
  (await core.repository.listWorkoutExercises(we.workoutId))[0]!.notes;

async function addNote(text: string): Promise<void> {
  click('Exercise menu');
  click('Add note');
  fireEvent.input(await screen.findByLabelText('Note'), { target: { value: text } });
  click('Save');
}

describe('exercise notes on the card', () => {
  afterEach(cleanup);

  it('adds a note mid-workout and shows it under the name', async () => {
    const { core, we } = await setup();
    await addNote('Seat at 4');
    await waitFor(async () => expect(await saved(core, we)).toBe('Seat at 4'));
    await screen.findByText('Seat at 4');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stops the note box at 2,000 characters but shows a longer stored note whole', async () => {
    const { core, we } = await setup();
    const long = 'x'.repeat(2001);
    await core.workouts.setExerciseNote(we.id, long);
    cleanup();
    const [stored] = await core.repository.listWorkoutExercises(we.workoutId);
    render(
      <CoreContext.Provider value={core}>
        <ExerciseCard item={stored!} exercise={press} />
      </CoreContext.Provider>,
    );
    await screen.findByRole('button', { name: 'Log set' });
    click('Exercise menu');
    click('Edit note');
    const box = (await screen.findByLabelText('Note')) as HTMLTextAreaElement;
    expect(box.getAttribute('maxlength')).toBe('2000');
    expect(box.value).toBe(long);
  });

  it('edits the note, starting from the saved text', async () => {
    const { core, we } = await setup();
    await addNote('Seat at 4');
    await screen.findByText('Seat at 4');
    click('Exercise menu');
    click('Edit note');
    const box = (await screen.findByLabelText('Note')) as HTMLTextAreaElement;
    expect(box.value).toBe('Seat at 4');
    fireEvent.input(box, { target: { value: 'Seat at 6' } });
    click('Save');
    await screen.findByText('Seat at 6');
    expect(await saved(core, we)).toBe('Seat at 6');
  });

  it('clears the note when the box is emptied', async () => {
    const { core, we } = await setup();
    await addNote('Seat at 4');
    await screen.findByText('Seat at 4');
    click('Exercise menu');
    click('Edit note');
    fireEvent.input(await screen.findByLabelText('Note'), { target: { value: '' } });
    click('Save');
    await waitFor(() => expect(screen.queryByText('Seat at 4')).toBeNull());
    expect(await saved(core, we)).toBeUndefined();
    click('Exercise menu');
    expect(screen.getByRole('button', { name: 'Add note' })).toBeTruthy();
  });

  it('Cancel changes nothing', async () => {
    const { core, we } = await setup();
    click('Exercise menu');
    click('Add note');
    fireEvent.input(await screen.findByLabelText('Note'), { target: { value: 'Nope' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' }).at(-1)!);
    expect(screen.queryByText('Nope')).toBeNull();
    expect(await saved(core, we)).toBeUndefined();
  });
});

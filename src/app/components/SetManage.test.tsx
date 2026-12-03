import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Core } from '../../core';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { ExerciseCard } from './ExerciseCard';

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

const bench = make('a', 'Bench Press (Barbell)');
const squat = make('b', 'Squat (Barbell)');

async function setup(
  withSets: number,
): Promise<{ core: Core; first: WorkoutExercise; second: WorkoutExercise }> {
  const { repo } = createMemoryRepository();
  await repo.putExercise(bench);
  await repo.putExercise(squat);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const workout = await core.workouts.startWorkout();
  const first = await core.workouts.addExercise(workout.id, bench.id);
  const second = await core.workouts.addExercise(workout.id, squat.id);
  for (let i = 0; i < withSets; i++) {
    await core.workouts.logSet(first.id, {
      weight: 100 + i * 10,
      reps: 5,
      rir: 2,
      kind: 'working',
    });
  }
  render(
    <CoreContext.Provider value={core}>
      <ExerciseCard item={first} exercise={bench} onChanged={() => undefined} />
      <ConfirmHost />
    </CoreContext.Provider>,
  );
  await screen.findByRole('button', { name: 'Log set' });
  if (withSets > 0) await screen.findByRole('list', { name: 'Logged sets' });
  return { core, first, second };
}

const click = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

describe('editing and managing', () => {
  afterEach(cleanup);

  it('edits a logged set', async () => {
    const { core, first } = await setup(1);
    click('Edit set 1');
    fireEvent.input(within(screen.getByRole('dialog')).getByLabelText('Weight'), {
      target: { value: '120' },
    });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '1' }));
    click('Save');
    await waitFor(async () => {
      const [s] = await core.repository.listSets({ workoutExerciseId: first.id });
      expect(s).toMatchObject({ weight: 120, reps: 5, rir: 1 });
    });
    await screen.findByText('120 × 5');
  });

  it('deletes a set after confirming and renumbers the rest', async () => {
    const { core, first } = await setup(3);
    click('Edit set 2');
    click('Delete');
    await screen.findByText('Delete this set?');
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1)!);
    await waitFor(async () => {
      const sets = await core.repository.listSets({ workoutExerciseId: first.id });
      expect(sets.map((s) => [s.order, s.weight]).sort()).toEqual([
        [0, 100],
        [1, 120],
      ]);
    });
  });

  it('blocks swap when there are sets and offers to add another exercise', async () => {
    await setup(1);
    click('Exercise menu');
    expect(screen.queryByRole('button', { name: 'Swap exercise' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Add another exercise after this one' }),
    ).toBeTruthy();
  });

  it('offers swap when the card has no sets', async () => {
    await setup(0);
    click('Exercise menu');
    expect(screen.getByRole('button', { name: 'Swap exercise' })).toBeTruthy();
  });

  it('moves an exercise down', async () => {
    const { core, first, second } = await setup(0);
    click('Exercise menu');
    click('Move down');
    await waitFor(async () => {
      const rows = (await core.repository.listWorkoutExercises(first.workoutId)).sort(
        (a, b) => a.order - b.order,
      );
      expect(rows.map((r) => r.id)).toEqual([second.id, first.id]);
    });
  });

  it('removes an empty exercise without asking', async () => {
    const { core, first } = await setup(0);
    click('Exercise menu');
    click('Remove');
    await waitFor(async () => {
      const rows = await core.repository.listWorkoutExercises(first.workoutId);
      expect(rows.map((r) => r.id)).not.toContain(first.id);
    });
  });

  it('asks before removing an exercise that has sets', async () => {
    const { core, first } = await setup(2);
    click('Exercise menu');
    click('Remove');
    await screen.findByText('Remove this exercise?');
    fireEvent.click(screen.getByRole('button', { name: 'Remove', hidden: false }));
    await waitFor(async () => {
      expect(await core.repository.listSets({ workoutExerciseId: first.id })).toHaveLength(0);
    });
  });

  it('sets the rest time from the menu: exercise, then routine item, then default', async () => {
    const { core, first } = await setup(0);
    const defaultSeconds = await core.settings.get('defaultRestSeconds');
    expect(await core.workouts.effectiveRestSeconds(first.id)).toBe(defaultSeconds);
    click('Exercise menu');
    const picker = screen.getByLabelText(
      'Rest time for Bench Press (Barbell)',
    ) as HTMLSelectElement;
    expect(picker.value).toBe('');
    fireEvent.change(picker, { target: { value: '150' } });
    await waitFor(async () => expect(await core.workouts.effectiveRestSeconds(first.id)).toBe(150));
    expect(
      (screen.getByLabelText('Rest time for Bench Press (Barbell)') as HTMLSelectElement).value,
    ).toBe('150');
    fireEvent.change(screen.getByLabelText('Rest time for Bench Press (Barbell)'), {
      target: { value: '' },
    });
    await waitFor(async () =>
      expect(await core.workouts.effectiveRestSeconds(first.id)).toBe(defaultSeconds),
    );
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import { builtinExercises, seedExercises } from '../../core/data/seed';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { ExercisePicker, matchesSearch, putRecentFirst } from './ExercisePicker';

const make = (id: string, name: string, equipment: Exercise['equipment']): Exercise => ({
  id,
  name,
  equipment,
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

async function setup() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(make('a', 'Bench Press (Barbell)', 'barbell'));
  await repo.putExercise(make('b', 'Bench Press (Dumbbell)', 'dumbbell'));
  await repo.putExercise(make('c', 'Squat (Barbell)', 'barbell'));
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const onPick = vi.fn();
  render(
    <CoreContext.Provider value={core}>
      <ExercisePicker open onClose={() => undefined} onPick={onPick} />
    </CoreContext.Provider>,
  );
  await screen.findByText('Squat (Barbell)');
  return { onPick };
}

describe('ExercisePicker', () => {
  afterEach(cleanup);

  it('filters "bench db" down to Bench Press (Dumbbell)', async () => {
    await setup();
    fireEvent.input(screen.getByLabelText('Search exercises'), { target: { value: 'bench db' } });
    await waitFor(() => expect(screen.queryByText('Squat (Barbell)')).toBeNull());
    expect(screen.queryByText('Bench Press (Barbell)')).toBeNull();
    expect(screen.getByText('Bench Press (Dumbbell)')).toBeTruthy();
  });

  it('narrows by equipment chip and reports the tapped exercise', async () => {
    const { onPick } = await setup();
    fireEvent.click(screen.getByRole('button', { name: /^Dumbbell$/ }));
    await waitFor(() => expect(screen.queryByText('Squat (Barbell)')).toBeNull());
    fireEvent.click(screen.getByText('Bench Press (Dumbbell)'));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  });
});

describe('ExercisePicker Cardio chip', () => {
  afterEach(cleanup);

  it('shows the twelve built-in cardio exercises plus custom ones', async () => {
    const { repo } = createMemoryRepository();
    const clock = () => new Date('2026-12-01T10:00:00Z');
    const core = createCore({ repository: repo as never, platform: {} as never, clock });
    await seedExercises(repo, clock);
    await core.exercises.createCustom({
      name: 'Boxing (Bag)',
      equipment: 'other',
      primaryMuscle: 'full_body',
      type: 'cardio',
    });
    render(
      <CoreContext.Provider value={core}>
        <ExercisePicker open onClose={() => undefined} onPick={() => undefined} />
      </CoreContext.Provider>,
    );
    await screen.findByText('Boxing (Bag)');
    fireEvent.click(screen.getByRole('button', { name: 'Cardio' }));
    const builtins = builtinExercises.filter((e) => e.type === 'cardio').map((e) => e.name);
    expect(builtins).toHaveLength(12);
    await waitFor(() =>
      expect(screen.getByRole('list', { name: 'Exercises' }).children).toHaveLength(13),
    );
    for (const name of [...builtins, 'Boxing (Bag)']) expect(screen.getByText(name)).toBeTruthy();
  });
});

describe('search helpers', () => {
  it('matches words in any order, ignoring case', () => {
    expect(matchesSearch('Bench Press (Dumbbell)', 'PRESS bench')).toBe(true);
    expect(matchesSearch('Squat (Barbell)', 'bench')).toBe(false);
  });

  it('puts recently used exercises first', () => {
    const list = [make('a', 'A', 'other'), make('b', 'B', 'other'), make('c', 'C', 'other')];
    expect(putRecentFirst(list, ['c', 'zzz', 'b']).map((e) => e.id)).toEqual(['c', 'b', 'a']);
  });
});

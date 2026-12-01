import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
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

describe('LogScreen', () => {
  afterEach(cleanup);

  it('starts a workout and adds two exercises in order', async () => {
    const { repo } = createMemoryRepository();
    await repo.putExercise(make('a', 'Bench Press (Barbell)'));
    await repo.putExercise(make('b', 'Lat Pulldown'));
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date('2026-12-01T10:00:00Z'),
    });
    render(
      <CoreContext.Provider value={core}>
        <LogScreen />
      </CoreContext.Provider>,
    );

    fireEvent.click(await screen.findByText('Start empty workout'));
    fireEvent.click(await screen.findByText('Add exercise'));
    fireEvent.click(await screen.findByRole('button', { name: 'Bench Press (Barbell)' }));
    await screen.findByRole('heading', { name: 'Bench Press (Barbell)' });
    fireEvent.click(screen.getByText('Add exercise'));
    fireEvent.click(await screen.findByRole('button', { name: 'Lat Pulldown' }));
    await screen.findByRole('heading', { name: 'Lat Pulldown' });

    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(['Bench Press (Barbell)', 'Lat Pulldown']);
    await waitFor(() =>
      expect(screen.getByLabelText('Elapsed time').textContent).toMatch(/\d+:\d\d/),
    );
  });
});

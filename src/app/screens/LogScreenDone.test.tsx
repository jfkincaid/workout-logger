import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore, type Core } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost, ToastHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { LogScreen } from './LogScreen';

const ex = (id: string, name: string): Exercise => ({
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

async function setup(): Promise<{ core: Core; ids: string[] }> {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
  const { repo } = createMemoryRepository();
  for (const e of [ex('a', 'Alpha'), ex('b', 'Bravo'), ex('c', 'Charlie')])
    await repo.putExercise(e);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date(),
  });
  return { core, ids: [] };
}

async function startThree(core: Core): Promise<string[]> {
  const w = await core.workouts.startWorkout();
  const ids: string[] = [];
  for (const e of ['a', 'b', 'c']) ids.push((await core.workouts.addExercise(w.id, e)).id);
  return ids;
}

function mount(core: Core) {
  return render(
    <CoreContext.Provider value={core}>
      <LogScreen />
      <ConfirmHost />
      <ToastHost />
    </CoreContext.Provider>,
  );
}

/** Names of the cards on screen, top to bottom, open or folded. */
function order(): string[] {
  return Array.from(document.querySelectorAll('section.card, button.done-card')).map((el) =>
    el.tagName === 'BUTTON'
      ? `done:${el.getAttribute('aria-label')?.replace('Reopen ', '')}`
      : (el.getAttribute('aria-label') ?? ''),
  );
}

const done = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name: `Done with ${name}` }));
};

describe('Done button on exercise cards', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('folds a card to the bottom with its working sets; next one rises', async () => {
    const { core } = await setup();
    const [a] = await startThree(core);
    await core.workouts.logSet(a!, { kind: 'working', weight: 185, reps: 8, rir: null });
    await core.workouts.logSet(a!, { kind: 'working', weight: 185, reps: 7, rir: null });
    await core.workouts.logSet(a!, { kind: 'warmup', weight: 95, reps: 10, rir: null });
    mount(core);
    await screen.findByRole('button', { name: 'Done with Alpha' });
    done('Alpha');
    await screen.findByRole('button', { name: 'Reopen Alpha' });
    expect(order()).toEqual(['Bravo', 'Charlie', 'done:Alpha']);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Reopen Alpha' }).textContent).toContain(
        '185 × 8, 185 × 7',
      ),
    );
    expect(screen.getByRole('button', { name: 'Reopen Alpha' }).textContent).not.toContain('95');
    done('Bravo');
    await screen.findByRole('button', { name: 'Reopen Bravo' });
    expect(order()).toEqual(['Charlie', 'done:Alpha', 'done:Bravo']);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Reopen Bravo' }).textContent).toContain(
        'No working sets',
      ),
    );
  });

  it('reopens in its saved place, and a set can be logged', async () => {
    const { core } = await setup();
    await startThree(core);
    mount(core);
    await screen.findByRole('button', { name: 'Done with Alpha' });
    done('Alpha');
    done('Bravo');
    await screen.findByRole('button', { name: 'Reopen Bravo' });
    fireEvent.click(screen.getByRole('button', { name: 'Reopen Alpha' }));
    await waitFor(() => expect(order()).toEqual(['Alpha', 'Charlie', 'done:Bravo']));
    const card = screen.getByRole('region', { name: 'Alpha' });
    const weight = await within(card).findByLabelText(/^Weight/);
    fireEvent.input(weight, { target: { value: '100' } });
    fireEvent.input(within(card).getByLabelText('Reps', { selector: 'input' }), {
      target: { value: '5' },
    });
    fireEvent.click(within(card).getByRole('button', { name: 'Log set' }));
    await waitFor(async () => {
      const w = await core.workouts.getActive();
      const list = await core.repository.listSets({ workoutId: w!.id });
      expect(list).toHaveLength(1);
    });
  });

  it('never changes the saved order', async () => {
    const { core } = await setup();
    const ids = await startThree(core);
    const w = await core.workouts.getActive();
    mount(core);
    await screen.findByRole('button', { name: 'Done with Alpha' });
    done('Alpha');
    await screen.findByRole('button', { name: 'Reopen Alpha' });
    done('Bravo');
    await screen.findByRole('button', { name: 'Reopen Bravo' });
    const rows = (await core.repository.listWorkoutExercises(w!.id)).sort(
      (x, y) => x.order - y.order,
    );
    expect(rows.map((r) => r.id)).toEqual(ids);
  });

  it('does not ask to save the routine when only Done was used', async () => {
    const { core } = await setup();
    const r = await core.routines.create('Push');
    for (const e of ['a', 'b', 'c']) await core.routines.addItem(r.id, e);
    const w = await core.workouts.startWorkout({ routineId: r.id });
    const wes = await core.repository.listWorkoutExercises(w.id);
    for (const we of wes) {
      await core.workouts.logSet(we.id, { kind: 'working', weight: 100, reps: 5, rir: null });
    }
    mount(core);
    await screen.findByRole('button', { name: 'Done with Alpha' });
    done('Alpha');
    await screen.findByRole('button', { name: 'Reopen Alpha' });
    fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }));
    const dialog = await screen.findByRole('dialog', { name: 'Finish workout?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Finish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    await screen.findByText(/Workout finished/);
    expect(screen.queryByText(/Save changes to this routine/)).toBeNull();
    expect(await core.settings.get('doneExercises')).toBeNull();
  });

  it('survives a reload of the screen', async () => {
    const { core } = await setup();
    await startThree(core);
    mount(core);
    await screen.findByRole('button', { name: 'Done with Alpha' });
    done('Alpha');
    await screen.findByRole('button', { name: 'Reopen Alpha' });
    cleanup();
    mount(core);
    await screen.findByRole('button', { name: 'Reopen Alpha' });
    expect(order()).toEqual(['Bravo', 'Charlie', 'done:Alpha']);
  });

  it('moves past a folded card and disables Move up on the top card', async () => {
    const { core } = await setup();
    await startThree(core);
    mount(core);
    await screen.findByRole('button', { name: 'Done with Bravo' });
    done('Bravo');
    await screen.findByRole('button', { name: 'Reopen Bravo' });
    const charlie = screen.getByRole('region', { name: 'Charlie' });
    fireEvent.click(within(charlie).getByRole('button', { name: 'Exercise menu' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Move up' }));
    await waitFor(() => expect(order()).toEqual(['Charlie', 'Alpha', 'done:Bravo']));
    const top = screen.getByRole('region', { name: 'Charlie' });
    fireEvent.click(within(top).getByRole('button', { name: 'Exercise menu' }));
    expect((await screen.findByRole('button', { name: 'Move up' })).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('ignores a value left from another workout', async () => {
    const { core } = await setup();
    await startThree(core);
    await core.settings.set('doneExercises', { workoutId: 'other', workoutExerciseIds: ['x'] });
    mount(core);
    await screen.findByRole('button', { name: 'Done with Alpha' });
    expect(order()).toEqual(['Alpha', 'Bravo', 'Charlie']);
  });
});

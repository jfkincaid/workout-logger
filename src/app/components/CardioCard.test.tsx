import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Core } from '../../core';
import type { CardioPiece, Exercise, Workout, WorkoutExercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { DoneCard } from './DoneCard';
import { ExerciseCard } from './ExerciseCard';
import { durationText, pieceText } from './PieceList';

const stamp = '2026-12-01T00:00:00.000Z';
const base = {
  secondaryMuscles: [],
  source: 'custom' as const,
  archived: false,
  createdAt: stamp,
  updatedAt: stamp,
};
const walk: Exercise = {
  ...base,
  id: 'walk',
  name: 'Walk (Treadmill)',
  equipment: 'machine',
  primaryMuscle: 'full_body',
  type: 'cardio',
  cardioSettings: ['speed', 'incline'],
};
const outdoor: Exercise = { ...walk, id: 'out', name: 'Walk (Outdoor)', cardioSettings: [] };
const bench: Exercise = {
  ...base,
  id: 'bench',
  name: 'Bench Press (Barbell)',
  equipment: 'barbell',
  primaryMuscle: 'chest',
};

const pads: Exercise = {
  ...walk,
  id: 'pads',
  name: 'Boxing (Pads)',
  cardioSettings: [],
  cardioStyle: 'rounds',
};

const piece = (order: number, seconds: number, distance: number | null = null): CardioPiece => ({
  id: `old-${order}`,
  order,
  seconds,
  distance,
  distanceUnit: 'mi',
  speed: null,
  incline: null,
  level: null,
  effort: null,
  completedAt: '2026-11-20T15:00:00.000Z',
  createdAt: '2026-11-20T15:00:00.000Z',
  updatedAt: '2026-11-20T15:00:00.000Z',
});

const oldWorkout: Workout = {
  id: 'old',
  status: 'finished',
  routineId: null,
  startedAt: '2026-11-20T14:00:00.000Z',
  finishedAt: '2026-11-20T15:00:00.000Z',
  localDate: '2026-11-20',
  timeZone: 'America/New_York',
  pauses: [],
  updatedAt: '2026-11-20T15:00:00.000Z',
};

interface Setup {
  core: Core;
  item: WorkoutExercise;
}

async function setup(ex: Exercise = walk, last: CardioPiece[] = []): Promise<Setup> {
  const { repo } = createMemoryRepository();
  await repo.putExercise(ex);
  await repo.putExercise(bench);
  if (last.length > 0) {
    await repo.putWorkout(oldWorkout);
    await repo.putWorkoutExercise({
      id: 'old-we',
      workoutId: 'old',
      exerciseId: ex.id,
      order: 0,
      routineItemId: null,
      pieces: last,
    });
  }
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
      <ConfirmHost />
    </CoreContext.Provider>,
  );
  return { core, item };
}

const type = (label: string, value: string): void => {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
};
const value = (label: string): string => (screen.getByLabelText(label) as HTMLInputElement).value;
const button = (name: string): HTMLButtonElement =>
  screen.getByRole('button', { name }) as HTMLButtonElement;
const rows = (): string[] =>
  within(screen.getByRole('list', { name: 'Logged time' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent ?? '');

async function logFirst(): Promise<void> {
  await screen.findByRole('button', { name: 'Log' });
  type('Min', '30');
  type('Miles', '2.1');
  fireEvent.click(button('Log'));
  await screen.findByRole('list', { name: 'Logged time' });
}

describe('cardio text', () => {
  it('shows m:ss, or h:mm:ss from an hour', () => {
    expect(durationText(30)).toBe('0:30');
    expect(durationText(1800)).toBe('30:00');
    expect(durationText(3723)).toBe('1:02:03');
  });
  it('lists what was recorded and leaves out the rest', () => {
    const full = { ...piece(0, 120, 0.15), speed: 6, incline: 2, effort: 8 };
    expect(pieceText(full)).toBe('2:00 · 0.15 mi · 6.0 mph · 2% · effort 8');
    expect(pieceText({ ...piece(0, 60), level: 7 })).toBe('1:00 · level 7');
  });
});

describe('cardio card', () => {
  afterEach(cleanup);

  it('shows Min, Sec, Miles, Effort and only the settings the exercise lists', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log' });
    for (const label of ['Min', 'Sec', 'Miles', 'Speed', 'Incline', 'Effort']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect(screen.queryByLabelText('Level')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Log set' })).toBeNull();
    cleanup();
    await setup(outdoor);
    await screen.findByRole('button', { name: 'Log' });
    expect(screen.queryByLabelText('Speed')).toBeNull();
    expect(screen.queryByLabelText('Incline')).toBeNull();
  });

  it('disables Log at 0:00 and with a box out of range', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log' });
    expect(button('Log').disabled).toBe(true);
    type('Sec', '30');
    expect(button('Log').disabled).toBe(false);
    for (const [label, bad] of [
      ['Sec', '60'],
      ['Min', '1.5'],
      ['Miles', '-1'],
      ['Speed', '51'],
      ['Incline', '41'],
      ['Effort', '11'],
    ] as const) {
      const before = value(label);
      type(label, bad);
      expect(button('Log').disabled).toBe(true);
      type(label, before);
      expect(button('Log').disabled).toBe(false);
    }
    type('Incline', '-3');
    expect(button('Log').disabled).toBe(false);
  });

  it('keeps a half-typed decimal in every decimal box', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log' });
    for (const label of ['Miles', 'Speed', 'Incline']) {
      type(label, '5');
      await waitFor(() => expect(value(label)).toBe('5'));
      type(label, '5.');
      // Let any redraw happen before looking again.
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(value(label)).toBe('5.');
    }
  });

  it('shows the effort words under the box', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log' });
    type('Effort', '7');
    expect(screen.getByText('7 · Very hard')).toBeTruthy();
  });

  it('logs a piece, folds the row, and repeats the last two', async () => {
    const { core } = await setup();
    const log = vi.spyOn(core.workouts, 'logPiece');
    const repeat = vi.spyOn(core.workouts, 'repeatPieces');
    await logFirst();
    expect(log).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ seconds: 1800, distance: 2.1 }),
    );
    expect(rows()).toEqual(['30:00 · 2.1 mi']);
    await waitFor(() => expect(screen.queryByLabelText('Min')).toBeNull());
    expect(screen.queryByText(/^Total/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Repeat last 2' })).toBeNull();

    fireEvent.click(button('Add interval'));
    // With no last time, the row starts as a copy of the piece just logged.
    expect(value('Min')).toBe('30');
    type('Min', '2');
    type('Miles', '');
    fireEvent.click(button('Log'));
    expect(await screen.findByText('Total 32:00 · 2.1 mi')).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: 'Repeat last 2' }));
    expect(repeat).toHaveBeenCalledWith(expect.any(String), 2);
    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(screen.getByText('Total 1:04:00 · 4.2 mi')).toBeTruthy();
  });

  it('saves one piece when Log is tapped twice', async () => {
    const { core, item } = await setup();
    await screen.findByRole('button', { name: 'Log' });
    type('Min', '5');
    const log = button('Log');
    fireEvent.click(log);
    fireEvent.click(log);
    await screen.findByRole('list', { name: 'Logged time' });
    const saved = await core.repository.listWorkoutExercises(item.workoutId);
    expect(saved[0]?.pieces).toHaveLength(1);
  });

  it('has no rest time in its menu and counts intervals before removing', async () => {
    await setup();
    await logFirst();
    fireEvent.click(button('Exercise menu'));
    expect(screen.queryByText('Set rest time')).toBeNull();
    expect(screen.getByText("This exercise has logged time, so it can't be swapped.")).toBeTruthy();
    fireEvent.click(button('Remove'));
    expect(await screen.findByText('Its 1 logged interval is deleted too.')).toBeTruthy();
  });

  it('leaves a strength card on the same screen unchanged', async () => {
    const { core, item } = await setup();
    const benchItem = await core.workouts.addExercise(item.workoutId, bench.id);
    render(
      <CoreContext.Provider value={core}>
        <ExerciseCard item={benchItem} exercise={bench} />
      </CoreContext.Provider>,
    );
    const card = screen.getByRole('region', { name: bench.name });
    expect(await within(card).findByRole('button', { name: 'Log set' })).toBeTruthy();
    expect(within(card).getByLabelText('Weight')).toBeTruthy();
    expect(within(card).queryByLabelText('Min')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Exercise menu' }));
    expect(screen.getByText('Set rest time')).toBeTruthy();
  });
});

describe('rounds card (fix 43c)', () => {
  afterEach(cleanup);

  it('has Rounds, Min and Sec at 3:00, and no Miles or Effort', async () => {
    await setup(pads);
    await screen.findByRole('button', { name: 'Log' });
    expect(['Rounds', 'Min', 'Sec'].map(value)).toEqual(['1', '3', '00']);
    expect(screen.queryByLabelText('Miles')).toBeNull();
    expect(screen.queryByLabelText('Effort')).toBeNull();
    for (const bad of ['0', '31', '1.5', '']) {
      type('Rounds', bad);
      await waitFor(() => expect(button('Log').disabled).toBe(true));
    }
    type('Rounds', '30');
    await waitFor(() => expect(button('Log').disabled).toBe(false));
  });

  it('offers Time a round in place of Start, and its timer has no Next', async () => {
    const { core, item } = await setup(pads);
    await screen.findByRole('button', { name: 'Log' });
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    fireEvent.click(button('Time a round'));
    const timer = (await screen.findByRole('timer')).parentElement!;
    expect(within(timer).getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(within(timer).queryByRole('button', { name: 'Next' })).toBeNull();
    const stop = vi.spyOn(core.workouts, 'stopCardioTimer');
    fireEvent.click(button('Stop'));
    await screen.findByRole('list', { name: 'Logged time' });
    expect(stop).toHaveBeenCalledWith(item.id, expect.any(Object), { next: false });
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain('timed');
  });

  it('keeps Start and Next on a treadmill card', async () => {
    await setup();
    await screen.findByRole('button', { name: 'Log' });
    expect(screen.queryByRole('button', { name: 'Time a round' })).toBeNull();
    fireEvent.click(button('Start'));
    await screen.findByRole('timer');
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
  });

  it('shows Effort with the setting on', async () => {
    const { repo } = createMemoryRepository();
    await repo.putExercise(pads);
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date('2026-12-01T10:00:00Z'),
    });
    await core.settings.set('rateEachRound', true);
    const workout = await core.workouts.startWorkout();
    const item = await core.workouts.addExercise(workout.id, pads.id);
    render(
      <CoreContext.Provider value={core}>
        <ExerciseCard item={item} exercise={pads} />
      </CoreContext.Provider>,
    );
    expect(await screen.findByLabelText('Effort')).toBeTruthy();
  });

  it('logs several rounds, then adds and repeats one', async () => {
    const { core, item } = await setup(pads);
    await screen.findByRole('button', { name: 'Log' });
    type('Rounds', '3');
    fireEvent.click(button('Log'));
    expect(await screen.findByText('Total 3 rounds · 9:00')).toBeTruthy();
    expect(rows()).toEqual(['Round 1 · 3:00', 'Round 2 · 3:00', 'Round 3 · 3:00']);

    fireEvent.click(await screen.findByRole('button', { name: 'Add round' }));
    expect(['Rounds', 'Min', 'Sec'].map(value)).toEqual(['1', '3', '00']);
    fireEvent.click(button('Log'));
    await waitFor(() => expect(rows()).toHaveLength(4));
    await waitFor(() => expect(button('Repeat last round').disabled).toBe(false));
    fireEvent.click(button('Repeat last round'));
    await waitFor(() => expect(rows()).toHaveLength(5));
    expect(screen.getByText('Total 5 rounds · 15:00')).toBeTruthy();

    render(
      <CoreContext.Provider value={core}>
        <DoneCard item={item} exercise={pads} onReopen={() => undefined} />
      </CoreContext.Provider>,
    );
    expect(await screen.findByText('5 rounds · 15:00')).toBeTruthy();
  });

  it('counts rounds in Last time', async () => {
    await setup(pads, [piece(0, 180)]);
    expect(await screen.findByText('Last time (Nov 20): 1 round, 3:00')).toBeTruthy();
    cleanup();
    await setup(
      pads,
      Array.from({ length: 6 }, (_, i) => piece(i, 180)),
    );
    expect(await screen.findByText('Last time (Nov 20): 6 rounds, 18:00')).toBeTruthy();
  });
});

describe('Last time on a cardio card', () => {
  afterEach(cleanup);

  it('says First time with no history', async () => {
    await setup();
    expect(await screen.findByText('First time')).toBeTruthy();
  });

  it('shows one piece and starts from it', async () => {
    await setup(walk, [{ ...piece(0, 1800, 2.1), speed: 3 }]);
    expect(await screen.findByText('Last time (Nov 20): 30:00 · 2.1 mi')).toBeTruthy();
    expect(value('Min')).toBe('30');
    expect(value('Sec')).toBe('');
    expect(value('Miles')).toBe('2.1');
    expect(value('Speed')).toBe('3');
  });

  it('sums ten pieces', async () => {
    const ten = Array.from({ length: 10 }, (_, i) => piece(i, 150, 0.18));
    await setup(walk, ten);
    expect(
      await screen.findByText('Last time (Nov 20): 10 intervals, 25:00 · 1.8 mi'),
    ).toBeTruthy();
  });

  it('leaves distance out when none was logged', async () => {
    await setup(walk, [piece(0, 60), piece(1, 30)]);
    expect(await screen.findByText('Last time (Nov 20): 2 intervals, 1:30')).toBeTruthy();
  });
});

describe('cardio Done card', () => {
  afterEach(cleanup);

  it('sums the time, and says when there is none', async () => {
    const { core, item } = await setup();
    render(
      <CoreContext.Provider value={core}>
        <DoneCard item={item} exercise={walk} onReopen={() => undefined} />
      </CoreContext.Provider>,
    );
    expect(await screen.findByText('No time logged')).toBeTruthy();
    await logFirst();
    const done = screen.getByRole('button', { name: `Reopen ${walk.name}` });
    await waitFor(() => expect(done.textContent).toContain('30:00 · 2.1 mi'));
  });
});

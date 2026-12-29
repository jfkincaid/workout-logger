import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Core } from '../../core';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { CardioTimer } from './CardioTimer';
import { ExerciseCard } from './ExerciseCard';

const stamp = '2026-12-01T00:00:00.000Z';
const walk: Exercise = {
  id: 'walk',
  name: 'Walk (Treadmill)',
  equipment: 'machine',
  primaryMuscle: 'full_body',
  secondaryMuscles: [],
  type: 'cardio',
  cardioSettings: ['speed', 'incline'],
  source: 'custom',
  archived: false,
  createdAt: stamp,
  updatedAt: stamp,
};
const bike: Exercise = {
  ...walk,
  id: 'bike',
  name: 'Bike (Stationary)',
  cardioSettings: ['level'],
};

interface Setup {
  core: Core;
  item: WorkoutExercise;
  other: WorkoutExercise;
  show: (...shown: [WorkoutExercise, Exercise][]) => void;
}

async function setup(): Promise<Setup> {
  const { repo } = createMemoryRepository();
  await repo.putExercise(walk);
  await repo.putExercise(bike);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date(),
  });
  const workout = await core.workouts.startWorkout();
  const item = await core.workouts.addExercise(workout.id, walk.id);
  const other = await core.workouts.addExercise(workout.id, bike.id);
  const show = (...shown: [WorkoutExercise, Exercise][]): void => {
    render(
      <CoreContext.Provider value={core}>
        {shown.map(([we, ex]) => (
          <ExerciseCard key={we.id} item={we} exercise={ex} />
        ))}
        <ConfirmHost />
      </CoreContext.Provider>,
    );
  };
  return { core, item, other, show };
}

const button = (name: string): HTMLButtonElement =>
  screen.getByRole('button', { name }) as HTMLButtonElement;
const type = (label: string, value: string): void => {
  fireEvent.input(screen.getByLabelText(label), { target: { value } });
};
const clock = (): string => screen.getByRole('timer').textContent ?? '';
const pass = async (seconds: number): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
  });
};
async function start(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByRole('timer');
}

describe('cardio timer', () => {
  beforeEach(() => {
    // setTimeout stays real so that findBy and waitFor still work.
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('has no Next button with showNext off', () => {
    render(
      <CardioTimer
        startedAt="2026-12-01T10:00:00.000Z"
        onStop={() => undefined}
        onNext={() => undefined}
        onCancel={() => undefined}
        invalid={false}
        saving={false}
        showNext={false}
      />,
    );
    expect(button('Stop')).toBeTruthy();
    expect(button('Cancel')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });

  it('starts at 0:00 and counts up', async () => {
    const { core, item, show } = await setup();
    const started = vi.spyOn(core.workouts, 'startCardioTimer');
    show([item, walk]);
    await start();
    expect(started).toHaveBeenCalledWith(item.id);
    expect(clock()).toBe('0:00');
    expect(screen.queryByLabelText('Min')).toBeNull();
    expect(screen.queryByLabelText('Sec')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Log' })).toBeNull();
    expect(screen.getByLabelText('Miles')).toBeTruthy();
    await pass(75);
    expect(clock()).toBe('1:15');
    expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('Timer 1 minute 15 seconds');
  });

  it('shows the whole time at once after a reopen', async () => {
    const { core, item, show } = await setup();
    await core.workouts.startCardioTimer(item.id);
    vi.setSystemTime(new Date('2026-12-01T10:10:00Z'));
    show([item, walk]);
    expect((await screen.findByRole('timer')).textContent).toBe('10:00');
  });

  it('Stop passes the boxes and opens the new piece', async () => {
    const { core, item, show } = await setup();
    const stop = vi.spyOn(core.workouts, 'stopCardioTimer');
    show([item, walk]);
    await start();
    type('Speed', '3');
    type('Incline', '5');
    await pass(90);
    fireEvent.click(button('Stop'));
    expect(await screen.findByRole('dialog', { name: 'Edit interval' })).toBeTruthy();
    expect(stop).toHaveBeenCalledWith(
      item.id,
      { distance: null, speed: 3, incline: 5, level: null, effort: null },
      { next: false },
    );
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    const row = within(screen.getByRole('list', { name: 'Logged time' })).getByRole('listitem');
    expect(row.textContent).toBe('1:30 · 3.0 mph · 5% timed');
  });

  it('Next logs the piece, opens no sheet and starts again at 0:00', async () => {
    const { core, item, show } = await setup();
    const stop = vi.spyOn(core.workouts, 'stopCardioTimer');
    show([item, walk]);
    await start();
    type('Speed', '3');
    await pass(30);
    fireEvent.click(button('Next'));
    await screen.findByRole('list', { name: 'Logged time' });
    await waitFor(() => expect(clock()).toBe('0:00'));
    expect(stop).toHaveBeenCalledWith(item.id, expect.objectContaining({ speed: 3 }), {
      next: true,
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    // The boxes refill from the piece just logged.
    expect((screen.getByLabelText('Speed') as HTMLInputElement).value).toBe('3');
    expect(screen.queryByRole('button', { name: 'Add interval' })).toBeNull();
  });

  it('Cancel asks, and only Discard drops the timer', async () => {
    const { core, item, show } = await setup();
    const cancel = vi.spyOn(core.workouts, 'cancelCardioTimer');
    show([item, walk]);
    await start();
    fireEvent.click(button('Cancel'));
    let dialog = await screen.findByRole('dialog', { name: 'Discard this timer?' });
    expect(within(dialog).getByText("It hasn't been saved.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(cancel).not.toHaveBeenCalled();
    expect(screen.getByRole('timer')).toBeTruthy();

    fireEvent.click(button('Cancel'));
    dialog = await screen.findByRole('dialog', { name: 'Discard this timer?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());
    expect(cancel).toHaveBeenCalledWith(item.id);
    expect(screen.queryByRole('list', { name: 'Logged time' })).toBeNull();
    expect(screen.getByLabelText('Min')).toBeTruthy();
  });

  it('allows one timer: the other card says which has it', async () => {
    const { item, other, show } = await setup();
    show([item, walk], [other, bike]);
    const cards = [walk, bike].map((ex) => screen.getByRole('region', { name: ex.name }));
    const second = within(cards[1]!);
    fireEvent.click(await within(cards[0]!).findByRole('button', { name: 'Start' }));
    expect(await second.findByText('A timer is running on Walk (Treadmill).')).toBeTruthy();
    expect((second.getByRole('button', { name: 'Start' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('logs the piece on pause and disables Start', async () => {
    const { core, item, show } = await setup();
    show([item, walk]);
    await start();
    await pass(20);
    await act(async () => {
      await core.workouts.pauseWorkout(item.workoutId);
    });
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());
    expect(screen.getByRole('list', { name: 'Logged time' }).textContent).toBe('0:20 timed');
    expect(button('Start').disabled).toBe(true);
  });

  it('tags timed pieces only', async () => {
    const { core, item, show } = await setup();
    await core.workouts.startCardioTimer(item.id);
    vi.setSystemTime(new Date('2026-12-01T10:01:00Z'));
    await core.workouts.stopCardioTimer(item.id, {
      distance: null,
      speed: null,
      incline: null,
      level: null,
      effort: null,
    });
    await core.workouts.logPiece(item.id, {
      seconds: 120,
      distance: null,
      speed: null,
      incline: null,
      level: null,
      effort: null,
    });
    show([item, walk]);
    const list = await screen.findByRole('list', { name: 'Logged time' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['1:00 timed', '2:00']);
    expect(screen.getByRole('button', { name: 'Interval 1, 1:00, timed' })).toBeTruthy();
  });
});

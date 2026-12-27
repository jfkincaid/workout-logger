import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import type {
  CoreEventName,
  CoreEvents,
  DaySummary,
  HistoryQuery,
  PluginContext,
  Workout,
  WorkoutSummary,
} from '../../plugin-api';
import calendarPlugin from './index';
import { CalendarScreen } from './CalendarScreen';
import { addMonths, daysInMonth, monthGrid } from './grid';
import { registry } from '../registry';

// Made-up fixture: workouts in December 2026, two of them on the same day.
function workout(id: string, localDate: string, name: string): Workout {
  return {
    id,
    status: 'finished',
    name,
    routineId: null,
    startedAt: `${localDate}T12:00:00.000Z`,
    finishedAt: `${localDate}T12:52:00.000Z`,
    localDate,
    timeZone: 'America/New_York',
    pauses: [],
    updatedAt: `${localDate}T12:52:00.000Z`,
  };
}

const summary = (w: Workout): WorkoutSummary => ({
  workout: w,
  exerciseCount: 3,
  workingSetCount: 9,
  warmupSetCount: 1,
  cardioSeconds: 0,
  durationSeconds: 3120,
});

function setup(initial: Workout[], weekStartsOn: 0 | 1 = 0) {
  let workouts = initial;
  const handlers = new Map<string, Array<(p: never) => void>>();
  const history = {
    workoutDays: async (from: string, to: string): Promise<DaySummary[]> => {
      const days = new Map<string, string[]>();
      for (const w of workouts) {
        if (w.localDate >= from && w.localDate <= to) {
          days.set(w.localDate, [...(days.get(w.localDate) ?? []), w.id]);
        }
      }
      return [...days].map(([localDate, workoutIds]) => ({
        localDate,
        workoutIds,
        workingSetCount: 9,
      }));
    },
    listWorkouts: async (opts: { from?: string; to?: string }) =>
      workouts
        .filter((w) => w.localDate >= (opts.from ?? '') && w.localDate <= (opts.to ?? '9'))
        .map(summary),
  } as unknown as HistoryQuery;
  const ctx = {
    pluginId: 'calendar',
    history,
    // 4 December 2026, around noon on the phone's clock.
    platform: { now: () => new Date(2026, 11, 4, 12, 0, 0).getTime() },
    settings: { core: async () => ({ weekStartsOn }) },
    events: {
      on: <E extends CoreEventName>(name: E, fn: (p: CoreEvents[E]) => void) => {
        handlers.set(name, [...(handlers.get(name) ?? []), fn as (p: never) => void]);
        return () => undefined;
      },
    },
    ui: {
      linkTo: (t: { core?: string; workoutId?: string }) => `#/workout/${t.workoutId ?? ''}`,
    },
  } as unknown as PluginContext;
  render(<CalendarScreen params={{}} ctx={ctx} />);
  const emit = async (name: CoreEventName): Promise<void> => {
    await act(async () => {
      for (const h of handlers.get(name) ?? []) h({} as never);
    });
  };
  return { emit, setWorkouts: (list: Workout[]) => (workouts = list) };
}

const base = [
  workout('w1', '2026-12-02', 'Push Day'),
  workout('w2', '2026-12-04', 'Pull Day'),
  workout('w3', '2026-12-04', 'Evening Arms'),
  workout('w0', '2026-11-30', 'Leg Day'),
];

describe('month grid', () => {
  it('starts a month that begins on a Tuesday under the right column', () => {
    // December 2026 starts on a Tuesday.
    const sunday = monthGrid({ year: 2026, month: 12 }, 0);
    expect(sunday[0]?.slice(0, 3)).toEqual([null, null, '2026-12-01'].map((v) => v));
    const monday = monthGrid({ year: 2026, month: 12 }, 1);
    expect(monday[0]?.slice(0, 2)).toEqual([null, '2026-12-01']);
  });

  it('handles a month starting on Sunday and on Monday', () => {
    // February 2026 starts on a Sunday; June 2026 starts on a Monday.
    expect(monthGrid({ year: 2026, month: 2 }, 0)[0]?.[0]).toBe('2026-02-01');
    expect(monthGrid({ year: 2026, month: 2 }, 1)[0]?.[6]).toBe('2026-02-01');
    expect(monthGrid({ year: 2026, month: 6 }, 1)[0]?.[0]).toBe('2026-06-01');
    expect(monthGrid({ year: 2026, month: 6 }, 0)[0]?.[1]).toBe('2026-06-01');
  });

  it('knows leap Februaries', () => {
    expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
    expect(daysInMonth({ year: 2026, month: 2 })).toBe(28);
    expect(daysInMonth({ year: 2100, month: 2 })).toBe(28);
    const cells = monthGrid({ year: 2028, month: 2 }, 0).flat();
    expect(cells).toContain('2028-02-29');
    expect(cells.every((c) => c === null || c.startsWith('2028-02'))).toBe(true);
  });

  it('moves across year ends', () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('Calendar plugin', () => {
  afterEach(cleanup);

  it('is registered with a Calendar tab at order 30', () => {
    expect(registry.some((e) => e.plugin === calendarPlugin && e.builtIn)).toBe(true);
    const tabs: unknown[] = [];
    calendarPlugin.activate({
      ui: {
        registerNavTab: (d: unknown) => (tabs.push(d), () => undefined),
        registerScreen: () => () => undefined,
      },
    } as unknown as PluginContext);
    expect(tabs).toEqual([expect.objectContaining({ label: 'Calendar', order: 30 })]);
  });

  it('shows the month, today outlined, dots, and the count', async () => {
    setup(base);
    expect(screen.getByText('December 2026')).toBeTruthy();
    await screen.findByText('3 workouts this month');
    const today = screen.getByLabelText(/Fri, Dec 4, 2026/);
    expect(today.getAttribute('data-today')).toBe('true');
    expect(today.getAttribute('data-has-workout')).toBe('true');
    expect(screen.getByLabelText(/Wed, Dec 2, 2026/).getAttribute('data-has-workout')).toBe('true');
    expect(screen.getByLabelText(/Thu, Dec 3, 2026/).getAttribute('data-has-workout')).toBeNull();
  });

  it('puts Monday first when the week starts on Monday', async () => {
    setup(base, 1);
    await screen.findByText('3 workouts this month');
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads[0]).toBe('Mon');
    expect(heads[6]).toBe('Sun');
  });

  it('lists a day with two workouts and links each to its detail', async () => {
    setup(base);
    await screen.findByText('3 workouts this month');
    fireEvent.click(screen.getByLabelText(/Fri, Dec 4, 2026/));
    const first = await screen.findByText('Pull Day');
    expect(first.closest('a')?.getAttribute('href')).toBe('#/workout/w2');
    expect(screen.getByText('Evening Arms').closest('a')?.getAttribute('href')).toBe(
      '#/workout/w3',
    );
  });

  it('says so when a tapped day has no workouts', async () => {
    setup(base);
    await screen.findByText('3 workouts this month');
    fireEvent.click(screen.getByLabelText(/Thu, Dec 3, 2026/));
    await screen.findByText('No workouts this day.');
  });

  it('changes month with the arrows and by swiping', async () => {
    setup(base);
    await screen.findByText('3 workouts this month');
    fireEvent.click(screen.getByLabelText('Previous month'));
    await screen.findByText('1 workout this month');
    expect(screen.getByText('November 2026')).toBeTruthy();
    const grid = screen.getByRole('grid');
    const base0 = { pointerId: 1, isPrimary: true, bubbles: true };
    fireEvent.pointerDown(grid, { ...base0, clientX: 250, clientY: 100 });
    fireEvent.pointerUp(grid, { ...base0, clientX: 100, clientY: 105 });
    await screen.findByText('December 2026');
    fireEvent.pointerDown(grid, { ...base0, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(grid, { ...base0, clientX: 250, clientY: 100 });
    await screen.findByText('November 2026');
    // A mostly vertical drag is a scroll, not a swipe.
    fireEvent.pointerDown(grid, { ...base0, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(grid, { ...base0, clientX: 160, clientY: 300 });
    expect(screen.getByText('November 2026')).toBeTruthy();
  });

  it('refreshes when a workout is finished, edited, deleted or restored', async () => {
    const { emit, setWorkouts } = setup(base);
    await screen.findByText('3 workouts this month');
    setWorkouts([...base, workout('w9', '2026-12-10', 'New One')]);
    await emit('workout.finished');
    await screen.findByText('4 workouts this month');
    setWorkouts(base);
    await emit('workout.deleted');
    await screen.findByText('3 workouts this month');
    setWorkouts([base[0] as Workout]);
    await emit('data.restored');
    await screen.findByText('1 workout this month');
    setWorkouts([workout('w5', '2026-12-20', 'Moved')]);
    await emit('workout.edited');
    await waitFor(() => {
      const moved = screen.getByLabelText(/Sun, Dec 20, 2026/);
      expect(moved.getAttribute('data-has-workout')).toBe('true');
    });
    expect(
      within(screen.getByRole('grid'))
        .getByLabelText(/Wed, Dec 2, 2026/)
        .getAttribute('data-has-workout'),
    ).toBeNull();
  });
});

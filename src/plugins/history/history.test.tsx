import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import type {
  CardioPiece,
  SlotProps,
  WorkoutDetail,
  CoreEventName,
  CoreEvents,
  Exercise,
  HistoryQuery,
  PluginContext,
  SetWithContext,
  Workout,
  WorkoutSet,
  WorkoutSummary,
} from '../../plugin-api';
import { setLabel } from './format';
import { ExerciseHistoryScreen } from './ExerciseHistoryScreen';
import { HistoryScreen } from './HistoryScreen';
import historyPlugin from './index';
import { registry } from '../registry';
import { SessionCard } from './SessionCard';

// Made-up fixture: workouts in two months, one exercise with 25 sessions.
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

const cardioOnly = new Set<string>(); // workout ids listed as cardio with no sets

function summary(w: Workout): WorkoutSummary {
  const cardio = cardioOnly.has(w.id);
  return {
    workout: w,
    exerciseCount: 3,
    workingSetCount: cardio ? 0 : 9,
    warmupSetCount: cardio ? 0 : 1,
    cardioSeconds: cardio ? 1200 : 0,
    durationSeconds: 3120,
  };
}

function exercise(id: string, name: string): Exercise {
  return {
    id,
    name,
    equipment: 'barbell',
    primaryMuscle: 'chest',
    secondaryMuscles: [],
    source: 'custom',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as Exercise;
}

function makeSet(id: string, w: Workout, order: number, kind: 'warmup' | 'working'): WorkoutSet {
  return {
    id,
    workoutId: w.id,
    workoutExerciseId: `${w.id}-we`,
    exerciseId: 'bench',
    order,
    kind,
    weight: kind === 'warmup' ? 95 : 185,
    weightUnit: 'lb',
    reps: kind === 'warmup' ? 10 : 8,
    rir: kind === 'warmup' ? null : 2,
    completedAt: w.startedAt,
    createdAt: w.startedAt,
    updatedAt: w.startedAt,
  };
}

// jsdom may lack PointerEvent; this stand-in carries the coordinates the swipe code reads.
if (typeof window.PointerEvent === 'undefined') {
  class FakePointerEvent extends MouseEvent {
    pointerId: number;
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.isPrimary = init.isPrimary ?? true;
    }
  }
  (window as unknown as { PointerEvent: unknown }).PointerEvent = FakePointerEvent;
}

function swipe(el: Element, from: [number, number], to: [number, number]): void {
  const base = { pointerId: 1, isPrimary: true, bubbles: true };
  fireEvent.pointerDown(el, { ...base, clientX: from[0], clientY: from[1] });
  fireEvent.pointerMove(el, { ...base, clientX: to[0], clientY: to[1] });
  fireEvent.pointerUp(el, { ...base, clientX: to[0], clientY: to[1] });
}

function setup(initial: Workout[], requestDelete?: (id: string) => Promise<boolean>) {
  let workouts = initial;
  // 25 bench sessions, one per day in January 2026, newest first.
  const benchWorkouts = Array.from({ length: 25 }, (_, i) =>
    workout(`b${i + 1}`, `2026-01-${String(25 - i).padStart(2, '0')}`, `Bench ${25 - i}`),
  );
  const benchSets: SetWithContext[] = benchWorkouts.flatMap((w) => [
    // Returned out of order on purpose: the screen sorts by set order.
    { set: makeSet(`${w.id}-s2`, w, 1, 'working'), workout: w },
    { set: makeSet(`${w.id}-s1`, w, 0, 'warmup'), workout: w },
  ]);
  const handlers = new Map<string, Array<(p: never) => void>>();
  const history = {
    listWorkouts: async () => workouts.map(summary),
    listExercises: async () => [exercise('bench', 'Bench Press'), exercise('row', 'Row')],
    lastPerformance: async (id: string) =>
      id === 'bench' ? { workoutId: 'b1', localDate: '2026-01-25', sets: [] } : null,
    setsForExercise: async () => benchSets,
  } as unknown as HistoryQuery;
  const ctx = {
    pluginId: 'history',
    history,
    events: {
      on: <E extends CoreEventName>(name: E, fn: (p: CoreEvents[E]) => void) => {
        const list = handlers.get(name) ?? [];
        list.push(fn as (p: never) => void);
        handlers.set(name, list);
        return () =>
          handlers.set(
            name,
            (handlers.get(name) ?? []).filter((h) => h !== fn),
          );
      },
    },
    ui: {
      linkTo: (t: { core?: string; workoutId?: string }) => `#/workout/${t.workoutId ?? ''}`,
    },
    ...(requestDelete ? { workouts: { requestDelete } } : {}),
  } as unknown as PluginContext;
  render(<HistoryScreen params={{}} ctx={ctx} />);
  const emit = async (name: CoreEventName): Promise<void> => {
    await act(async () => {
      for (const h of handlers.get(name) ?? []) h({} as never);
    });
  };
  return { emit, setWorkouts: (list: Workout[]) => (workouts = list), handlers };
}

const base = [
  workout('w3', '2026-12-02', 'Push Day'),
  workout('w2', '2026-11-30', 'Pull Day'),
  workout('w1', '2026-11-10', 'Leg Day'),
];

describe('History plugin', () => {
  afterEach(cleanup);

  it('is registered with a History tab at order 20', () => {
    expect(registry.some((e) => e.plugin === historyPlugin && e.builtIn)).toBe(true);
    const tabs: unknown[] = [];
    const screens: { id: string; title: string }[] = [];
    historyPlugin.activate({
      ui: {
        registerSlot: () => () => undefined,
        registerNavTab: (d: unknown) => (tabs.push(d), () => undefined),
        registerScreen: (d: { id: string; title: string }) => (screens.push(d), () => undefined),
      },
    } as unknown as PluginContext);
    expect(tabs).toEqual([expect.objectContaining({ label: 'History', order: 20 })]);
    expect(screens[0]?.title).toBe('Workouts');
    expect(screens[1]).toMatchObject({
      id: 'exercise',
      pathParams: ['exerciseId'],
    });
    expect(historyPlugin.manifest.version).toBe('1.3.0');
  });

  it('shows an exercise\'s sessions from its id, and "Exercise not found" for an unknown id', async () => {
    const w = workout('b1', '2026-01-25', 'Bench 25');
    const ctx = {
      pluginId: 'history',
      history: {
        getExercise: async (id: string) =>
          id === 'bench' ? exercise('bench', 'Bench Press') : null,
        setsForExercise: async () => [
          { set: makeSet('b1-s2', w, 1, 'working'), workout: w },
          { set: makeSet('b1-s1', w, 0, 'warmup'), workout: w },
        ],
      },
      events: { on: () => () => undefined },
      ui: { linkTo: () => '#/workout/b1' },
    } as unknown as PluginContext;
    render(<ExerciseHistoryScreen params={{ exerciseId: 'bench' }} ctx={ctx} />);
    await screen.findByRole('heading', { name: 'Bench Press' });
    await screen.findByText(/185/);
    cleanup();
    render(<ExerciseHistoryScreen params={{ exerciseId: 'nope' }} ctx={ctx} />);
    await screen.findByText('Exercise not found');
  });

  it('groups workouts by month, newest first, with a link to each', async () => {
    setup(base);
    await screen.findByText('Push Day');
    const months = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(months).toEqual(['December 2026', 'November 2026']);
    expect(screen.getAllByText('52 min · 3 exercises · 9 sets')).toHaveLength(3);
    const link = screen.getByText('Pull Day').closest('a');
    expect(link?.getAttribute('href')).toBe('#/workout/w2');
  });

  it('shows cardio time in place of 0 sets for a cardio-only workout', async () => {
    const { emit, setWorkouts } = setup(base);
    await screen.findByText('Push Day');
    setWorkouts([workout('c1', '2026-12-04', 'Walk Day')]);
    cardioOnly.add('c1');
    await emit('piece.logged');
    await screen.findByText('52 min · 3 exercises · Cardio 20 min');
    cardioOnly.clear();
  });

  it('refreshes when a workout finishes, is edited or deleted, or data is restored', async () => {
    const { emit, setWorkouts } = setup(base);
    await screen.findByText('Push Day');

    setWorkouts([workout('w4', '2026-12-03', 'New Day'), ...base]);
    await emit('workout.finished');
    await screen.findByText('New Day');

    setWorkouts([workout('w4', '2026-12-03', 'Renamed Day'), ...base]);
    await emit('workout.edited');
    await screen.findByText('Renamed Day');

    setWorkouts(base);
    await emit('workout.deleted');
    await waitFor(() => expect(screen.queryByText('Renamed Day')).toBeNull());

    setWorkouts([workout('w9', '2026-12-04', 'Restored Day')]);
    await emit('data.restored');
    await screen.findByText('Restored Day');
    expect(screen.queryByText('Push Day')).toBeNull();
  });

  it('stops listening when the screen goes away', async () => {
    const { handlers } = setup(base);
    await screen.findByText('Push Day');
    expect(handlers.get('workout.finished')).toHaveLength(1);
    cleanup();
    await waitFor(() => expect(handlers.get('workout.finished')).toEqual([]));
  });

  describe('swipe to delete', () => {
    const rowOf = (name: string): HTMLElement =>
      screen.getByText(name).closest('a.history__row') as HTMLElement;
    const deleteButton = (name: string): HTMLElement =>
      rowOf(name).parentElement!.querySelector('.history__delete') as HTMLElement;
    const isOpen = (name: string): boolean =>
      rowOf(name).parentElement!.classList.contains('history__swipe--open');

    it('declares the deleteWorkout capability', () => {
      expect(historyPlugin.manifest.capabilities).toEqual(['deleteWorkout']);
    });

    it('shows Delete after a left swipe past the threshold, not after a short one', async () => {
      setup(base, async () => true);
      await screen.findByText('Push Day');
      swipe(rowOf('Push Day'), [200, 10], [170, 12]); // 30 px: too short
      expect(isOpen('Push Day')).toBe(false);
      expect(deleteButton('Push Day').getAttribute('aria-hidden')).toBe('true');
      swipe(rowOf('Push Day'), [250, 10], [150, 12]); // 100 px
      expect(isOpen('Push Day')).toBe(true);
      expect(deleteButton('Push Day').getAttribute('aria-hidden')).toBeNull();
      expect(deleteButton('Push Day').tabIndex).toBe(0);
    });

    it('ignores a mostly vertical move', async () => {
      setup(base, async () => true);
      await screen.findByText('Push Day');
      swipe(rowOf('Push Day'), [200, 10], [120, 120]);
      expect(isOpen('Push Day')).toBe(false);
    });

    it('asks the core to delete the right workout, and closes the row', async () => {
      const asked: string[] = [];
      setup(base, async (id) => (asked.push(id), true));
      await screen.findByText('Pull Day');
      swipe(rowOf('Pull Day'), [250, 10], [100, 10]);
      fireEvent.click(deleteButton('Pull Day'));
      expect(asked).toEqual(['w2']);
      expect(isOpen('Pull Day')).toBe(false);
    });

    it('does not open the workout from the click after a drag', async () => {
      setup(base, async () => true);
      await screen.findByText('Push Day');
      window.location.hash = '#/log';
      const row = rowOf('Push Day');
      swipe(row, [250, 10], [100, 10]);
      expect(fireEvent.click(row)).toBe(false); // default prevented: no navigation
      await new Promise((resolve) => setTimeout(resolve, 150));
      // A plain tap on a closed row still opens the workout.
      swipe(row, [100, 10], [250, 10]); // swipe back closed
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(isOpen('Push Day')).toBe(false);
      expect(fireEvent.click(row)).toBe(true);
    });

    it('closes the first row when a second one opens', async () => {
      setup(base, async () => true);
      await screen.findByText('Push Day');
      swipe(rowOf('Push Day'), [250, 10], [100, 10]);
      expect(isOpen('Push Day')).toBe(true);
      swipe(rowOf('Leg Day'), [250, 10], [100, 10]);
      expect(isOpen('Leg Day')).toBe(true);
      expect(isOpen('Push Day')).toBe(false);
    });

    it('has no Delete button without the capability', async () => {
      setup(base);
      await screen.findByText('Push Day');
      expect(document.querySelector('.history__delete')).toBeNull();
      swipe(rowOf('Push Day'), [250, 10], [100, 10]);
      expect(document.querySelector('.history__swipe--open')).toBeNull();
    });
  });

  it('lists exercises with history and pages their sessions 20 at a time', async () => {
    setup(base);
    fireEvent.click(screen.getByText('Exercises'));
    await screen.findByText('Bench Press');
    expect(screen.queryByText('Row')).toBeNull(); // no history

    fireEvent.click(screen.getByText('Bench Press'));
    await screen.findByText('Show more');
    expect(document.querySelectorAll('.history__session')).toHaveLength(20);
    // Newest first, warm-up marked, sets in order.
    const first = document.querySelector('.history__session');
    expect(first?.textContent).toContain('Sun, Jan 25, 2026');
    expect(Array.from(first?.querySelectorAll('li') ?? []).map((li) => li.textContent)).toEqual([
      'W 95 × 10',
      '185 × 8 RIR 2',
    ]);

    fireEvent.click(screen.getByText('Show more'));
    await waitFor(() => expect(document.querySelectorAll('.history__session')).toHaveLength(25));
    expect(screen.queryByText('Show more')).toBeNull();
  });
});

describe('setLabel', () => {
  const w = workout('wx', '2026-12-01', 'Test');
  const working = makeSet('sx', w, 0, 'working');
  const warm = makeSet('sy', w, 0, 'warmup');

  it('keeps the plain form, RIR and the W prefix', () => {
    expect(setLabel(working)).toBe('185 × 8 RIR 2');
    expect(setLabel(warm)).toBe('W 95 × 10');
  });

  it('writes each and each-side sets in words', () => {
    const set = { ...working, weight: 50, rir: null };
    expect(setLabel(set, { weightMeans: 'each' })).toBe('50 each × 8');
    expect(setLabel(set, { sides: 'unilateral' })).toBe('50 × 8 each side');
    expect(setLabel(working, { weightMeans: 'each', sides: 'unilateral' })).toBe(
      '185 each × 8 each side RIR 2',
    );
  });
});

// ---------- Summary cards (task 37g) ----------
const NOW = new Date(2026, 11, 9, 12).getTime(); // Wed 2026-12-09, phone's local time

function detailOf(
  id: string,
  localDate: string,
  rows: {
    muscle: 'chest' | 'back' | 'quads';
    weightMeans?: 'each';
    sets: [number, number, number | null][];
  }[],
  status: 'finished' | 'in_progress' = 'finished',
  minutes = 60,
): WorkoutDetail {
  const start = `${localDate}T15:00:00.000Z`;
  const end = new Date(Date.parse(start) + minutes * 60000).toISOString();
  const w: Workout = {
    ...workout(id, localDate, id),
    status,
    startedAt: start,
    finishedAt: status === 'finished' ? end : null,
  };
  return {
    workout: w,
    exercises: rows.map((row, i) => ({
      workoutExercise: {
        id: `${id}-we${i}`,
        workoutId: id,
        exerciseId: `${id}-e${i}`,
        order: i,
        routineItemId: null,
      },
      exercise: {
        ...exercise(`${id}-e${i}`, `Ex ${i}`),
        primaryMuscle: row.muscle,
        ...(row.weightMeans ? { weightMeans: row.weightMeans } : {}),
      },
      sets: row.sets.map(([weight, reps, rir], j) => ({
        ...makeSet(`${id}-${i}-${j}`, w, j, 'working'),
        weight,
        reps,
        rir,
      })),
    })),
  };
}

function summaryCtx(initial: WorkoutDetail[], weekStartsOn: 0 | 1 = 0) {
  let details = initial;
  const handlers = new Map<string, Array<() => void>>();
  const ctx = {
    pluginId: 'history',
    platform: { now: () => NOW },
    settings: { core: async () => ({ weekStartsOn }) },
    history: {
      listWorkouts: async (opts: { from?: string; to?: string } = {}) =>
        details
          .filter(
            (d) =>
              d.workout.status === 'finished' &&
              (!opts.from || d.workout.localDate >= opts.from) &&
              (!opts.to || d.workout.localDate <= opts.to),
          )
          .map((d) => summary(d.workout)),
      getWorkout: async (id: string) => details.find((d) => d.workout.id === id) ?? null,
      convertWeight: (v: number) => v,
    },
    events: {
      on: (name: string, fn: () => void) => {
        handlers.set(name, [...(handlers.get(name) ?? []), fn]);
        return () =>
          handlers.set(
            name,
            (handlers.get(name) ?? []).filter((h) => h !== fn),
          );
      },
    },
    ui: { linkTo: () => '#/workout/x' },
  } as unknown as PluginContext;
  const emit = async (name: string): Promise<void> => {
    await act(async () => {
      for (const h of handlers.get(name) ?? []) h();
    });
  };
  return { ctx, emit, set: (d: WorkoutDetail[]) => (details = d) };
}

function piece(id: string, seconds: number, distance: number | null): CardioPiece {
  return {
    id,
    order: 0,
    seconds,
    distance,
    distanceUnit: 'mi',
    speed: null,
    incline: null,
    level: null,
    effort: null,
    completedAt: '2026-12-01T12:00:00.000Z',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
}

const walk: Exercise = { ...exercise('walk', 'Walk (Treadmill)'), type: 'cardio' };

function addCardio(d: WorkoutDetail, pieces: CardioPiece[]): WorkoutDetail {
  return {
    workout: d.workout,
    exercises: [
      ...d.exercises,
      {
        workoutExercise: {
          id: `${d.workout.id}-cardio`,
          workoutId: d.workout.id,
          exerciseId: walk.id,
          order: d.exercises.length,
          routineItemId: null,
          pieces,
        },
        exercise: walk,
        sets: [],
      },
    ],
  };
}

describe('cardio exercise history', () => {
  afterEach(cleanup);

  it('lists sessions with totals and interval counts, and reloads after a piece event', async () => {
    const one = workout('c1', '2026-12-01', 'Steady');
    const many = workout('c2', '2026-12-03', 'Intervals');
    let rows = [
      ...Array.from({ length: 6 }, (_, i) => ({
        piece: piece(`m${i}`, 120, 0.2),
        workoutExerciseId: 'we2',
        workout: many,
      })),
      { piece: piece('o', 1920, null), workoutExerciseId: 'we1', workout: one },
    ];
    const handlers = new Map<string, () => void>();
    const ctx = {
      pluginId: 'history',
      history: {
        getExercise: async () => walk,
        piecesForExercise: async () => rows,
      },
      events: {
        on: (name: string, fn: () => void) => {
          handlers.set(name, fn);
          return () => handlers.delete(name);
        },
      },
      ui: { linkTo: (t: { workoutId: string }) => `#/workout/${t.workoutId}` },
    } as unknown as PluginContext;
    render(<ExerciseHistoryScreen params={{ exerciseId: 'walk' }} ctx={ctx} />);
    await screen.findByText('12 min · 1.2 mi · 6 intervals');
    const sessions = [...document.querySelectorAll('.history__session')].map((e) => e.textContent);
    expect(sessions).toEqual([
      'Thu, Dec 3, 202612 min · 1.2 mi · 6 intervals',
      'Tue, Dec 1, 202632 min',
    ]);
    expect(screen.getByText('Thu, Dec 3, 2026').getAttribute('href')).toBe('#/workout/c2');

    for (const [name, seconds] of [
      ['piece.logged', 600],
      ['piece.edited', 900],
      ['piece.deleted', 1200],
    ] as const) {
      rows = [{ piece: piece('o', seconds, null), workoutExerciseId: 'we1', workout: one }];
      await act(async () => handlers.get(name)?.());
      await screen.findByText(`${seconds / 60} min`);
    }
  });
});

describe('Week card', () => {
  afterEach(cleanup);
  const card = (): HTMLElement => screen.getByLabelText('Week summary');

  const thisWeek = detailOf('t1', '2026-12-07', [
    {
      muscle: 'chest',
      sets: [
        [185, 8, 2],
        [185, 8, 3],
      ],
    },
    {
      muscle: 'back',
      weightMeans: 'each',
      sets: [
        [50, 8, 1],
        [50, 8, null],
      ],
    },
  ]);
  const lastWeek = detailOf('l1', '2026-12-02', [{ muscle: 'quads', sets: [[100, 10, 0]] }]);

  it('shows both weeks, the workout count and time, and muscle bars in order', async () => {
    const { ctx } = summaryCtx([thisWeek, lastWeek]);
    render(<HistoryScreen params={{}} ctx={ctx} />);
    await screen.findByLabelText('Week summary');
    const text = card().textContent ?? '';
    expect(text).toContain('Dec 6 to Dec 12');
    expect(text).toContain('Hard sets3last week 1');
    expect(text).toContain('Total volume'); // 1480 + 1480 + 800 + 800 = 4,560
    expect(text).toContain('4,560 lb');
    expect(text).toContain('last week 1,000 lb');
    expect(text).toContain('1 workout · 1 h 00 min');
    const labels = [...card().querySelectorAll('.summary__bar-label')].map((e) => e.textContent);
    expect(labels).toEqual(['Chest', 'Back']);
  });

  it('puts the boundary days in the right week under both week starts', async () => {
    const sat = detailOf('s', '2026-12-05', [{ muscle: 'chest', sets: [[100, 10, 1]] }]); // 1,000 lb
    const sun = detailOf('u', '2026-12-06', [{ muscle: 'chest', sets: [[200, 10, 1]] }]); // 2,000 lb
    const sunday = summaryCtx([sat, sun], 0);
    render(<HistoryScreen params={{}} ctx={sunday.ctx} />);
    await screen.findByLabelText('Week summary');
    expect(card().textContent).toContain('2,000 lb');
    expect(card().textContent).toContain('last week 1,000 lb');
    cleanup();
    const monday = summaryCtx([sat, sun], 1); // this week starts Mon 12-07: both are last week
    render(<HistoryScreen params={{}} ctx={monday.ctx} />);
    await screen.findByLabelText('Week summary');
    expect(card().textContent).toContain('0 lb');
    expect(card().textContent).toContain('last week 3,000 lb');
  });

  it('adds a cardio line only when either week has cardio', async () => {
    const s = summaryCtx([thisWeek, lastWeek]);
    render(<HistoryScreen params={{}} ctx={s.ctx} />);
    await screen.findByLabelText('Week summary');
    expect(card().textContent).not.toContain('Cardio');
    s.set([addCardio(thisWeek, [piece('p1', 5700, 3)]), lastWeek]);
    await s.emit('piece.logged');
    await waitFor(() =>
      expect(card().textContent).toContain('Cardio: 95 min this week, 0 min last week'),
    );
    s.set([thisWeek, addCardio(lastWeek, [piece('p2', 3600, null)])]);
    await s.emit('piece.edited');
    await waitFor(() =>
      expect(card().textContent).toContain('Cardio: 0 min this week, 60 min last week'),
    );
  });

  it('ignores in-progress workouts and hides when neither week has a finished one', async () => {
    const running = detailOf(
      'r',
      '2026-12-08',
      [{ muscle: 'chest', sets: [[100, 10, 1]] }],
      'in_progress',
    );
    const old = detailOf('o', '2026-11-10', [{ muscle: 'chest', sets: [[100, 10, 1]] }]);
    const { ctx } = summaryCtx([running, old]);
    render(<HistoryScreen params={{}} ctx={ctx} />);
    await screen.findByText('o'); // the list loaded
    expect(screen.queryByLabelText('Week summary')).toBeNull();
  });

  it('shows 0 this week when only last week has workouts, and a dash without RIR', async () => {
    const { ctx } = summaryCtx([
      detailOf('l', '2026-12-02', [{ muscle: 'chest', sets: [[100, 10, 1]] }]),
    ]);
    render(<HistoryScreen params={{}} ctx={ctx} />);
    await screen.findByLabelText('Week summary');
    expect(card().textContent).toContain('–no RIR logged');
    expect(card().textContent).toContain('last week 1');
    expect(card().textContent).toContain('0 workouts');
    expect(card().textContent).toContain('0 lb');
    expect(card().querySelectorAll('.summary__bar')).toHaveLength(0);
  });

  it('updates after an edit, a delete and a restore', async () => {
    const s = summaryCtx([thisWeek]);
    render(<HistoryScreen params={{}} ctx={s.ctx} />);
    await screen.findByLabelText('Week summary');
    expect(card().textContent).toContain('4,560 lb');
    s.set([detailOf('t1', '2026-12-07', [{ muscle: 'chest', sets: [[200, 8, 2]] }])]);
    await s.emit('workout.edited');
    await waitFor(() => expect(card().textContent).toContain('1,600 lb'));
    s.set([thisWeek, lastWeek]);
    await s.emit('data.restored');
    await waitFor(() => expect(card().textContent).toContain('last week 1,000 lb'));
    s.set([lastWeek]);
    await s.emit('workout.deleted');
    await waitFor(() => expect(card().textContent).toContain('0 workouts'));
  });
});

describe('Session card', () => {
  afterEach(cleanup);

  it('registers on workoutDetail.summary', () => {
    const slots: string[] = [];
    historyPlugin.activate({
      ui: {
        registerSlot: (name: string) => (slots.push(name), () => undefined),
        registerNavTab: () => () => undefined,
        registerScreen: () => () => undefined,
      },
    } as unknown as PluginContext);
    expect(slots).toEqual(['workoutDetail.summary']);
  });

  it('shows time, counts, both tiles and the muscle line', async () => {
    const d = detailOf(
      'x',
      '2026-12-01',
      [
        {
          muscle: 'quads',
          sets: [
            [100, 10, 1],
            [100, 10, 2],
            [100, 10, 5],
          ],
        },
        { muscle: 'chest', weightMeans: 'each', sets: [[50, 8, 0]] },
      ],
      'finished',
      58,
    );
    const { ctx } = summaryCtx([d]);
    const props: SlotProps = { ctx, workoutId: 'x' };
    render(<SessionCard {...props} />);
    const card = await screen.findByLabelText('Session summary');
    const text = card.textContent ?? '';
    expect(text).toContain('58 min · 2 exercises · 4 working sets');
    expect(text).toContain('Hard sets3');
    expect(text).toContain('Total volume');
    expect(text).toContain('3,800 lb');
    expect(text).toContain('Quads 2 · Chest 1');
  });

  it('adds the cardio part to the head line', async () => {
    const d = addCardio(detailOf('x', '2026-12-01', [{ muscle: 'chest', sets: [[100, 10, 1]] }]), [
      piece('p1', 1200, 1.1),
    ]);
    const { ctx } = summaryCtx([d]);
    render(<SessionCard ctx={ctx} workoutId="x" />);
    const card = await screen.findByLabelText('Session summary');
    expect(card.textContent).toContain('2 exercises · 1 working set · Cardio 20 min · 1.1 mi');
  });

  it('leaves out 0 working sets for a cardio-only workout', async () => {
    const d = addCardio(detailOf('x', '2026-12-01', []), [piece('p1', 1200, null)]);
    const { ctx } = summaryCtx([d]);
    render(<SessionCard ctx={ctx} workoutId="x" />);
    const card = await screen.findByLabelText('Session summary');
    expect(card.textContent).toContain('1 exercise · Cardio 20 min');
    expect(card.textContent).not.toContain('working set');
    expect(card.textContent).not.toContain('Hard sets');
    expect(card.textContent).not.toContain('Total volume');
  });

  it('shows nothing for an in-progress workout', async () => {
    const d = detailOf('x', '2026-12-01', [{ muscle: 'chest', sets: [[1, 1, 1]] }], 'in_progress');
    const { ctx } = summaryCtx([d]);
    const { container } = render(<SessionCard ctx={ctx} workoutId="x" />);
    await act(async () => undefined);
    expect(container.textContent).toBe('');
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/preact';
import type {
  CoreEventName,
  CoreEvents,
  Exercise,
  HistoryQuery,
  Muscle,
  PluginContext,
  Workout,
  WorkoutDetail,
  WorkoutSet,
} from '../../plugin-api';
import { registry } from '../registry';
import { DataScreen } from './DataScreen';
import dataPlugin from './index';

// Made-up fixture. "Today" is Thursday 2026-12-24, weeks start on Sunday:
// the columns are Nov 29, Dec 6, Dec 13 and Dec 20.
let n = 0;
function set(kind: 'warmup' | 'working', rir: number | null): WorkoutSet {
  n += 1;
  return {
    id: `s${n}`,
    kind,
    rir,
    weight: 100,
    weightUnit: 'lb',
    reps: 8,
    order: n,
  } as unknown as WorkoutSet;
}

function detail(
  id: string,
  localDate: string,
  parts: { muscle: Muscle; sets: WorkoutSet[] }[],
): WorkoutDetail {
  return {
    workout: {
      id,
      status: 'finished',
      localDate,
      finishedAt: `${localDate}T13:00:00.000Z`,
    } as unknown as Workout,
    exercises: parts.map((p, i) => ({
      workoutExercise: { id: `${id}-we${i}` },
      exercise: { id: `e-${p.muscle}`, primaryMuscle: p.muscle } as unknown as Exercise,
      sets: p.sets,
    })),
  } as unknown as WorkoutDetail;
}

const hard = (count: number): WorkoutSet[] =>
  Array.from({ length: count }, () => set('working', 1));

function setup(initial: WorkoutDetail[]) {
  let details = initial;
  const handlers = new Map<string, Array<(p: never) => void>>();
  const history = {
    listWorkouts: async (opts: { from?: string; to?: string }) =>
      details
        .filter(
          (d) =>
            d.workout.localDate >= (opts.from ?? '') && d.workout.localDate <= (opts.to ?? '9999'),
        )
        .map((d) => ({ workout: d.workout })),
    getWorkout: async (id: string) => details.find((d) => d.workout.id === id) ?? null,
  } as unknown as HistoryQuery;
  const ctx = {
    pluginId: 'data',
    history,
    settings: { core: async () => ({ weightUnit: 'lb', defaultRestSeconds: 90, weekStartsOn: 0 }) },
    platform: { now: () => new Date(2026, 11, 24, 12, 0, 0).getTime() },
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
  } as unknown as PluginContext;
  render(<DataScreen params={{}} ctx={ctx} />);
  const emit = async (name: CoreEventName): Promise<void> => {
    await act(async () => {
      for (const h of handlers.get(name) ?? []) h({} as never);
    });
  };
  return { emit, setDetails: (list: WorkoutDetail[]) => (details = list) };
}

const sample = (): WorkoutDetail[] => [
  detail('a', '2026-12-08', [{ muscle: 'quads', sets: hard(2) }]),
  detail('b', '2026-12-21', [
    { muscle: 'chest', sets: [...hard(9), set('warmup', null)] },
    { muscle: 'lower_back', sets: hard(1) },
  ]),
  detail('c', '2026-12-23', [{ muscle: 'chest', sets: hard(1) }]),
];

// Lifts card fixtures: named exercises with a weight, reps and RIR on each set.
function lset(weight: number, reps: number, rir: number | null = 2): WorkoutSet {
  n += 1;
  return { id: `s${n}`, kind: 'working', weight, reps, rir, order: n } as unknown as WorkoutSet;
}

function liftDetail(
  id: string,
  localDate: string,
  parts: { ex: Partial<Exercise> & { id: string; name: string }; sets: WorkoutSet[] }[],
): WorkoutDetail {
  return {
    workout: {
      id,
      status: 'finished',
      localDate,
      finishedAt: `${localDate}T13:00:00.000Z`,
    } as unknown as Workout,
    exercises: parts.map((p, i) => ({
      workoutExercise: { id: `${id}-we${i}` },
      exercise: { primaryMuscle: 'chest', ...p.ex } as unknown as Exercise,
      sets: p.sets,
    })),
  } as unknown as WorkoutDetail;
}

describe('Data plugin', () => {
  afterEach(cleanup);

  it('is registered and adds the Data screen and a Data tab', () => {
    expect(registry.some((e) => e.plugin === dataPlugin && e.builtIn)).toBe(true);
    expect(dataPlugin.manifest.id).toBe('data');
    const screens: unknown[] = [];
    const tabs: unknown[] = [];
    dataPlugin.activate({
      pluginId: 'data',
      ui: {
        registerScreen: (d: unknown) => (screens.push(d), () => undefined),
        registerNavTab: (d: unknown) => (tabs.push(d), () => undefined),
      },
    } as unknown as PluginContext);
    expect(screens).toEqual([expect.objectContaining({ id: 'data', title: 'Data' })]);
    expect(tabs).toEqual([
      expect.objectContaining({ label: 'Data', icon: 'chart', screenId: 'data', order: 40 }),
    ]);
  });

  it('sorts last among the built-in plugin tabs, so it falls under More (the bar fits two)', () => {
    const tabs: { label: string; order: number }[] = [];
    // Only the plugins that add tabs; the others need more of the context than this test fakes.
    for (const { plugin } of registry.filter((e) =>
      ['history', 'calendar', 'data'].includes(e.plugin.manifest.id),
    )) {
      void plugin.activate({
        pluginId: plugin.manifest.id,
        ui: {
          registerScreen: () => () => undefined,
          registerSlot: () => () => undefined,
          registerNavTab: (d: { label: string; order: number }) => (tabs.push(d), () => undefined),
        },
        events: { on: () => () => undefined },
        settings: { register: () => () => undefined },
        exports: { registerFormat: () => () => undefined },
      } as unknown as PluginContext);
    }
    const ordered = [...tabs].sort((a, b) => a.order - b.order).map((t) => t.label);
    expect(ordered).toEqual(['History', 'Calendar', 'Data']);
  });

  it('shows 4 week columns with headers and workout counts', async () => {
    setup(sample());
    await screen.findByText('All muscles');
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads).toEqual([
      'Muscle',
      'Week of Nov 291 workout'.replace('1 workout', '0 workouts'),
      'Week of Dec 61 workout',
      'Week of Dec 130 workouts',
      'Week of Dec 202 workouts',
    ]);
  });

  it('sorts muscles by total, puts All muscles last, and leaves a 0 cell blank', async () => {
    setup(sample());
    await screen.findByText('All muscles');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('rowheader')[0]?.textContent)).toEqual([
      'Chest',
      'Quads',
      'Lower back',
      'All muscles',
    ]);
    const chestThisWeek = screen.getByLabelText('Chest, week of Dec 20: 10 hard sets');
    expect(chestThisWeek.textContent).toBe('10');
    expect(chestThisWeek.getAttribute('data-shade')).toBe('4');
    const blank = screen.getByLabelText('Chest, week of Dec 6: 0 hard sets');
    expect(blank.textContent).toBe('');
    expect(screen.getByLabelText('Quads, week of Dec 6: 2 hard sets').textContent).toBe('2');
    expect(screen.getByLabelText('Lower back, week of Dec 20: 1 hard set').textContent).toBe('1');
    expect(screen.getByLabelText('All muscles, week of Dec 20: 11 hard sets').textContent).toBe(
      '11',
    );
  });

  it('shows the no-RIR line only when there are such sets, with singular wording', async () => {
    const { setDetails, emit } = setup(sample());
    await screen.findByText('All muscles');
    expect(screen.queryByText(/no RIR/)).toBeNull();

    setDetails([
      ...sample(),
      detail('d', '2026-12-22', [{ muscle: 'abs', sets: [set('working', null)] }]),
    ]);
    await emit('workout.edited');
    await screen.findByText('1 working set has no RIR, so it isn’t counted.');

    setDetails([
      ...sample(),
      detail('d', '2026-12-22', [
        { muscle: 'abs', sets: [set('working', null), set('working', null), set('working', null)] },
      ]),
    ]);
    await emit('workout.edited');
    await screen.findByText('3 working sets have no RIR, so they aren’t counted.');
    expect(screen.getByText(/Studies usually count 10 to 20 hard sets/)).toBeTruthy();
  });

  it('shows both empty states', async () => {
    const { setDetails, emit } = setup([]);
    await screen.findByText('No workouts in the last 4 weeks.');
    expect(screen.queryByRole('table')).toBeNull();

    setDetails([detail('x', '2026-12-22', [{ muscle: 'chest', sets: [set('working', 4)] }])]);
    await emit('data.restored');
    await screen.findByText('No hard sets yet. Hard sets are working sets with RIR 3 or less.');
  });

  it('reads again after a workout is edited', async () => {
    const { setDetails, emit } = setup(sample());
    await screen.findByText('All muscles');
    expect(screen.getByLabelText('Quads, week of Dec 6: 2 hard sets')).toBeTruthy();
    setDetails([detail('a', '2026-12-08', [{ muscle: 'quads', sets: hard(1) }])]);
    await emit('workout.edited');
    await waitFor(() =>
      expect(screen.getByLabelText('Quads, week of Dec 6: 1 hard set')).toBeTruthy(),
    );
  });
  describe('Lifts card', () => {
    const bench = { id: 'bench', name: 'Bench Press' };
    const fly = { id: 'fly', name: 'Dumbbell Fly', weightMeans: 'each' as const };
    const dip = { id: 'dip', name: 'Dip' };

    it('shows names, notes and dated best sets, and reads each-side weight as elsewhere', async () => {
      setup([
        liftDetail('a', '2026-12-07', [
          { ex: bench, sets: [lset(115, 8)] },
          { ex: fly, sets: [lset(226, 10)] },
        ]),
        liftDetail('b', '2026-12-14', [
          { ex: bench, sets: [lset(115, 9)] },
          { ex: fly, sets: [lset(226, 10)] },
        ]),
      ]);
      await screen.findByRole('region', { name: 'Lifts' });
      const lifts = within(screen.getByRole('region', { name: 'Lifts' }));
      expect(lifts.getByText('Bench Press')).toBeTruthy();
      expect(lifts.getByText('Same weight, 1 more rep')).toBeTruthy();
      expect(lifts.getByText('Same as last time')).toBeTruthy();
      expect(lifts.getAllByText('Dec 7')).toHaveLength(2);
      expect(lifts.getByText('115 × 8')).toBeTruthy();
      expect(lifts.getByText('115 × 9')).toBeTruthy();
      expect(lifts.getAllByText('226 each × 10')).toHaveLength(2);
      expect(lifts.getByText(/Best set = highest estimated max/)).toBeTruthy();
      expect(document.querySelector('svg.data__spark')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('shows the body-weight line only when such an exercise was left out', async () => {
      const { setDetails, emit } = setup([
        liftDetail('a', '2026-12-07', [{ ex: bench, sets: [lset(115, 8)] }]),
        liftDetail('b', '2026-12-14', [{ ex: bench, sets: [lset(120, 8)] }]),
      ]);
      await screen.findByText('Up 5 lb');
      expect(screen.queryByText(/Body-weight exercises/)).toBeNull();
      setDetails([
        liftDetail('a', '2026-12-07', [
          { ex: bench, sets: [lset(115, 8)] },
          { ex: dip, sets: [lset(0, 10)] },
        ]),
        liftDetail('b', '2026-12-14', [
          { ex: bench, sets: [lset(120, 8)] },
          { ex: dip, sets: [lset(0, 12)] },
        ]),
      ]);
      await emit('workout.edited');
      await screen.findByText('Body-weight exercises aren’t shown yet.');
      expect(screen.queryByText('Dip')).toBeNull();
    });

    it('offers Show all lifts only past 8 lifts, and reveals the rest', async () => {
      const make = (count: number): WorkoutDetail[] => {
        const exs = Array.from({ length: count }, (_, i) => ({ id: `x${i}`, name: `Lift ${i}` }));
        return [
          liftDetail(
            'a',
            '2026-12-07',
            exs.map((e) => ({ ex: e, sets: [lset(100, 8)] })),
          ),
          liftDetail(
            'b',
            '2026-12-14',
            exs.map((e) => ({ ex: e, sets: [lset(100, 9)] })),
          ),
        ];
      };
      const { setDetails, emit } = setup(make(8));
      await screen.findByText('Lift 0');
      expect(screen.queryByRole('button', { name: /Show all lifts/ })).toBeNull();

      setDetails(make(10));
      await emit('workout.edited');
      const button = await screen.findByRole('button', { name: 'Show all lifts (10)' });
      expect(screen.getAllByText(/^Lift \d$/)).toHaveLength(8);
      await act(async () => button.click());
      expect(screen.getAllByText(/^Lift \d$/)).toHaveLength(10);
      expect(screen.queryByRole('button', { name: /Show all lifts/ })).toBeNull();
    });
  });
});

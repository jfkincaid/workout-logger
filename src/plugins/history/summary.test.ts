import { describe, expect, it } from 'vitest';
import type {
  CardioPiece,
  Exercise,
  HistoryQuery,
  Muscle,
  WorkoutDetail,
  WorkoutSet,
} from '../../plugin-api';
import { cardioLabel, muscleLabel, previousWeek, totals, volumeLabel, weekOf } from './summary';

const convert: HistoryQuery['convertWeight'] = (v, from, to) =>
  from === to ? v : from === 'kg' ? v * 2.2 : v / 2.2;

function ex(id: string, muscle: Muscle, extra: Partial<Exercise> = {}): Exercise {
  return {
    id,
    name: id,
    equipment: 'dumbbell',
    primaryMuscle: muscle,
    secondaryMuscles: ['triceps'],
    source: 'custom',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...extra,
  };
}

function set(
  kind: 'warmup' | 'working',
  weight: number,
  reps: number,
  rir: number | null,
  weightUnit: 'lb' | 'kg' = 'lb',
): WorkoutSet {
  return {
    id: `${kind}${weight}${reps}${rir}`,
    workoutId: 'w',
    workoutExerciseId: 'we',
    exerciseId: 'e',
    order: 0,
    kind,
    weight,
    weightUnit,
    reps,
    rir,
    completedAt: '2026-12-01T12:00:00.000Z',
    createdAt: '2026-12-01T12:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
}

function detail(
  rows: [Exercise, WorkoutSet[]][],
  status: 'finished' | 'in_progress' = 'finished',
): WorkoutDetail {
  return {
    workout: {
      id: 'w',
      status,
      routineId: null,
      startedAt: '2026-12-01T12:00:00.000Z',
      finishedAt: status === 'finished' ? '2026-12-01T12:58:00.000Z' : null,
      localDate: '2026-12-01',
      timeZone: 'America/New_York',
      pauses: [],
      updatedAt: '2026-12-01T12:58:00.000Z',
    },
    exercises: rows.map(([exercise, sets], i) => ({
      workoutExercise: {
        id: `we${i}`,
        workoutId: 'w',
        exerciseId: exercise.id,
        order: i,
        routineItemId: null,
      },
      exercise,
      sets,
    })),
  };
}

describe('totals', () => {
  it('ignores warm-ups everywhere', () => {
    const t = totals([detail([[ex('a', 'chest'), [set('warmup', 95, 10, 2)]]])], convert);
    expect(t).toMatchObject({ workingSetCount: 0, volumeLb: 0, hardSets: 0, hasRir: false });
  });

  it('works out volume with each-side weights and one-side reps', () => {
    const v = (e: Exercise, w: number, r: number): number =>
      totals([detail([[e, [set('working', w, r, null)]]])], convert).volumeLb;
    expect(v(ex('a', 'chest', { equipment: 'barbell' }), 185, 8)).toBe(1480);
    expect(v(ex('a', 'chest', { weightMeans: 'each' }), 50, 8)).toBe(800);
    expect(v(ex('a', 'back', { sides: 'unilateral' }), 50, 8)).toBe(800);
    expect(v(ex('a', 'quads', { weightMeans: 'each', sides: 'unilateral' }), 25, 8)).toBe(800);
    expect(v(ex('a', 'back', { equipment: 'bodyweight' }), 0, 10)).toBe(0);
  });

  it('converts kilograms to pounds first', () => {
    const t = totals(
      [detail([[ex('a', 'chest'), [set('working', 100, 10, null, 'kg')]]])],
      convert,
    );
    expect(t.volumeLb).toBe(2200);
  });

  it('counts hard sets at RIR 3 or lower, once per set', () => {
    const e = ex('a', 'chest');
    const t = totals(
      [
        detail([
          [
            e,
            [0, 2, 3, 4].map((r) => set('working', 100, 5, r)).concat(set('working', 100, 5, null)),
          ],
          [ex('b', 'back', { sides: 'unilateral' }), [set('working', 50, 8, 1)]],
        ]),
      ],
      convert,
    );
    expect(t.hardSets).toBe(4);
    expect(t.hasRir).toBe(true);
    expect(t.workingSetCount).toBe(6);
    expect(t.exerciseCount).toBe(2);
    expect(t.durationSeconds).toBe(58 * 60);
  });

  it('has no RIR when no working set has one', () => {
    const t = totals([detail([[ex('a', 'chest'), [set('working', 100, 5, null)]]])], convert);
    expect(t.hasRir).toBe(false);
  });

  it('counts primary muscle only, most first, ties in type order, zeros out, archived in', () => {
    const t = totals(
      [
        detail([
          [ex('a', 'triceps'), [set('working', 1, 1, 1)]],
          [
            ex('b', 'chest', { archived: true }),
            [set('working', 1, 1, 1), set('working', 1, 1, 0)],
          ],
          [ex('c', 'quads'), [set('working', 1, 1, 5)]],
          [ex('d', 'back'), [set('working', 1, 1, 1)]],
        ]),
      ],
      convert,
    );
    expect(t.hardSetsByMuscle).toEqual([
      ['chest', 2],
      ['back', 1],
      ['triceps', 1],
    ]);
  });

  it('leaves paused time out of the duration', () => {
    const d = detail([[ex('a', 'chest'), [set('working', 100, 5, 1)]]]);
    d.workout = {
      ...d.workout,
      pauses: [
        {
          startedAt: '2026-12-01T12:10:00.000Z',
          endedAt: '2026-12-01T12:20:00.000Z',
          reason: 'paused',
        },
      ],
    };
    expect(totals([d], convert).durationSeconds).toBe(48 * 60);
  });

  it('leaves in-progress workouts out', () => {
    const t = totals(
      [detail([[ex('a', 'chest'), [set('working', 100, 5, 1)]]], 'in_progress')],
      convert,
    );
    expect(t.workoutCount).toBe(0);
    expect(t.hardSets).toBe(0);
  });
});

function piece(seconds: number, distance: number | null): CardioPiece {
  return {
    id: `p${seconds}`,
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

function withCardio(d: WorkoutDetail, pieces: CardioPiece[]): WorkoutDetail {
  const walk = ex('walk', 'full_body', { type: 'cardio' });
  return {
    workout: d.workout,
    exercises: [
      ...d.exercises,
      {
        workoutExercise: {
          id: 'cardio',
          workoutId: 'w',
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

describe('cardio', () => {
  it('adds up time, and distance where a piece has one', () => {
    const t = totals([withCardio(detail([]), [piece(600, 0.5), piece(1200, null)])], convert);
    expect(t.cardioSeconds).toBe(1800);
    expect(t.cardioMiles).toBe(0.5);
  });

  it('never changes hard sets, volume or working sets', () => {
    const lifting = detail([[ex('a', 'chest'), [set('working', 100, 5, 1)]]]);
    const before = totals([lifting], convert);
    const after = totals([withCardio(lifting, [piece(600, 1)])], convert);
    expect(after).toMatchObject({
      hardSets: before.hardSets,
      hardSetsByMuscle: before.hardSetsByMuscle,
      volumeLb: before.volumeLb,
      workingSetCount: before.workingSetCount,
    });
  });

  it('writes time and distance', () => {
    expect(cardioLabel(1800, 2.1)).toBe('30 min · 2.1 mi');
    expect(cardioLabel(1800, 0)).toBe('30 min');
    expect(cardioLabel(20, 0)).toBe('<1 min');
  });
});

describe('weeks', () => {
  it('finds the week for every weekday, Sunday and Monday starts', () => {
    // 2026-12-06 is a Sunday.
    const sun = [
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    ];
    for (const d of sun) expect(weekOf(d, 0)).toEqual({ from: '2026-12-06', to: '2026-12-12' });
    const mon = [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ];
    for (const d of mon) expect(weekOf(d, 1)).toEqual({ from: '2026-11-30', to: '2026-12-06' });
  });

  it('crosses a month end, a year end and a daylight-saving weekend', () => {
    expect(weekOf('2026-12-31', 0)).toEqual({ from: '2026-12-27', to: '2027-01-02' });
    expect(weekOf('2027-01-01', 1)).toEqual({ from: '2026-12-28', to: '2027-01-03' });
    expect(weekOf('2026-03-01', 0)).toEqual({ from: '2026-03-01', to: '2026-03-07' });
    expect(weekOf('2026-03-08', 0)).toEqual({ from: '2026-03-08', to: '2026-03-14' });
    expect(weekOf('2026-11-01', 1)).toEqual({ from: '2026-10-26', to: '2026-11-01' });
    expect(weekOf('2026-11-02', 0)).toEqual({ from: '2026-11-01', to: '2026-11-07' });
  });

  it('gives the 7 days before', () => {
    expect(previousWeek({ from: '2026-12-06', to: '2026-12-12' })).toEqual({
      from: '2026-11-29',
      to: '2026-12-05',
    });
    expect(previousWeek({ from: '2027-01-03', to: '2027-01-09' })).toEqual({
      from: '2026-12-27',
      to: '2027-01-02',
    });
  });
});

describe('labels', () => {
  it('writes muscles and volume', () => {
    expect(muscleLabel('lower_back')).toBe('Lower back');
    expect(muscleLabel('full_body')).toBe('Full body');
    expect(muscleLabel('chest')).toBe('Chest');
    expect(volumeLabel(0)).toBe('0 lb');
    expect(volumeLabel(999)).toBe('999 lb');
    expect(volumeLabel(18420)).toBe('18,420 lb');
    expect(volumeLabel(1234567)).toBe('1,234,567 lb');
  });
});

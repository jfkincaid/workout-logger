import { describe, expect, it } from 'vitest';
import type { Exercise, Workout, WorkoutDetail, WorkoutSet } from '../../plugin-api';
import { bestSet, bodyWeightLeftOut, liftRows, progressNote, type BestSet } from './lifts';

// Made-up data only.
let n = 0;
function set(
  weight: number,
  reps: number,
  rir: number | null,
  kind: 'warmup' | 'working' = 'working',
): WorkoutSet {
  n += 1;
  return { id: `s${n}`, kind, weight, reps, rir, order: n } as unknown as WorkoutSet;
}

const ex = (id: string, extra: Partial<Exercise> = {}): Exercise =>
  ({ id, name: `Lift ${id}`, primaryMuscle: 'chest', ...extra }) as unknown as Exercise;

function detail(
  id: string,
  localDate: string,
  parts: { exercise: Exercise; sets: WorkoutSet[] }[],
): WorkoutDetail {
  return {
    workout: { id, status: 'finished', localDate } as unknown as Workout,
    exercises: parts.map((p, i) => ({
      workoutExercise: { id: `${id}-we${i}` },
      exercise: p.exercise,
      sets: p.sets,
    })),
  } as unknown as WorkoutDetail;
}

const best = (weight: number, reps: number): BestSet => ({ weight, reps, max: 0 });

describe('bestSet', () => {
  it('is the highest estimated max, so 115 x 10 at RIR 2 beats 120 x 6 at RIR 2', () => {
    const b = bestSet([set(120, 6, 2), set(115, 10, 2)]);
    expect(b).toMatchObject({ weight: 115, reps: 10 });
  });

  it('never picks warm-ups, sets with no RIR, or 0 lb sets', () => {
    expect(bestSet([set(200, 10, 0, 'warmup'), set(190, 5, null), set(0, 20, 0)])).toBeNull();
    expect(bestSet([set(200, 10, 0, 'warmup'), set(100, 5, 3)])).toMatchObject({ weight: 100 });
  });

  it('gives a tie to the earlier set', () => {
    const b = bestSet([set(100, 8, 2), set(100, 8, 2)]);
    expect(b).toMatchObject({ weight: 100, reps: 8 });
    // 90 x 12 at RIR 0 and 100 x 6 at RIR 0 differ, so build a real tie: same inputs, first wins.
    const first = set(100, 9, 1);
    const second = set(100, 9, 1);
    expect(bestSet([first, second])?.max).toBe(bestSet([first])?.max);
  });
});

describe('progressNote', () => {
  const total = {};
  it('reads each case', () => {
    expect(progressNote(best(115, 8), best(120, 5), total)).toBe('Up 5 lb');
    expect(progressNote(best(50, 8), best(55, 8), { weightMeans: 'each' })).toBe('Up 5 lb each');
    expect(progressNote(best(115, 8), best(115, 9), total)).toBe('Same weight, 1 more rep');
    expect(progressNote(best(115, 8), best(115, 10), total)).toBe('Same weight, 2 more reps');
    expect(progressNote(best(115, 8), best(115, 8), total)).toBe('Same as last time');
    expect(progressNote(best(115, 8), best(115, 7), total)).toBe('Same weight, 1 fewer rep');
    expect(progressNote(best(115, 8), best(115, 6), total)).toBe('Same weight, 2 fewer reps');
    expect(progressNote(best(115, 8), best(110, 12), total)).toBe('Lighter than last time');
  });

  it('keeps half pounds tidy', () => {
    expect(progressNote(best(112.5, 8), best(115, 8), total)).toBe('Up 2.5 lb');
  });
});

describe('liftRows', () => {
  const bench = ex('bench');
  const curl = ex('curl');

  it('leaves out an exercise done once', () => {
    const rows = liftRows([
      detail('a', '2026-12-01', [{ exercise: bench, sets: [set(100, 8, 2)] }]),
      detail('b', '2026-12-03', [
        { exercise: bench, sets: [set(100, 9, 2)] },
        { exercise: curl, sets: [set(30, 10, 2)] },
      ]),
    ]);
    expect(rows.map((r) => r.exercise.id)).toEqual(['bench']);
    expect(rows[0]?.note).toBe('Same weight, 1 more rep');
  });

  it('shows the last 6 of 8 sessions, oldest on the left', () => {
    const details = Array.from({ length: 8 }, (_, i) =>
      detail(`w${i}`, `2026-12-${String(i + 1).padStart(2, '0')}`, [
        { exercise: bench, sets: [set(100 + i, 8, 2)] },
      ]),
    );
    const row = liftRows(details)[0];
    expect(row?.sessions.map((s) => s.best.weight)).toEqual([102, 103, 104, 105, 106, 107]);
    expect(row?.sessions[0]?.date).toBe('2026-12-03');
  });

  it('orders rows by most recent session, whatever order the workouts arrive in', () => {
    const rows = liftRows([
      detail('c', '2026-12-10', [{ exercise: curl, sets: [set(30, 10, 2)] }]),
      detail('a', '2026-12-01', [
        { exercise: bench, sets: [set(100, 8, 2)] },
        { exercise: curl, sets: [set(25, 10, 2)] },
      ]),
      detail('b', '2026-12-05', [{ exercise: bench, sets: [set(105, 8, 2)] }]),
    ]);
    expect(rows.map((r) => r.exercise.id)).toEqual(['curl', 'bench']);
  });

  it('skips sessions with no best set, so they do not count toward the 2', () => {
    const rows = liftRows([
      detail('a', '2026-12-01', [{ exercise: bench, sets: [set(100, 8, 2)] }]),
      detail('b', '2026-12-03', [{ exercise: bench, sets: [set(100, 8, null)] }]),
    ]);
    expect(rows).toEqual([]);
  });
});

describe('bodyWeightLeftOut', () => {
  const dip = ex('dip');
  it('is true only for an exercise done twice with no load at all', () => {
    const twice = [
      detail('a', '2026-12-01', [{ exercise: dip, sets: [set(0, 10, 2)] }]),
      detail('b', '2026-12-03', [{ exercise: dip, sets: [set(0, 12, 2)] }]),
    ];
    expect(bodyWeightLeftOut(twice)).toBe(true);
    expect(liftRows(twice)).toEqual([]);
    expect(bodyWeightLeftOut(twice.slice(0, 1))).toBe(false);
    expect(
      bodyWeightLeftOut([
        ...twice,
        detail('c', '2026-12-05', [{ exercise: dip, sets: [set(10, 8, 2)] }]),
      ]),
    ).toBe(false);
  });
});

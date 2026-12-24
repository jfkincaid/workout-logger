import { describe, expect, it } from 'vitest';
import type { Exercise, Muscle, Workout, WorkoutDetail, WorkoutSet } from '../../plugin-api';
import { lastWeeks, shortDate, weekOf } from './dates';
import { muscleRows, shadeOf, weeklyHardSets } from './hardSets';

// Made-up data. 2026-12-24 is a Thursday.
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
  localDate: string,
  parts: { muscle: Muscle; sets: WorkoutSet[] }[],
  status: 'finished' | 'in_progress' = 'finished',
): WorkoutDetail {
  n += 1;
  return {
    workout: {
      id: `w${n}`,
      status,
      localDate,
      finishedAt: status === 'finished' ? `${localDate}T13:00:00.000Z` : null,
    } as unknown as Workout,
    exercises: parts.map((p, i) => ({
      workoutExercise: { id: `we${n}-${i}` },
      exercise: { id: `e${i}`, primaryMuscle: p.muscle } as unknown as Exercise,
      sets: p.sets,
    })),
  } as unknown as WorkoutDetail;
}

const sunday = lastWeeks('2026-12-24', 0, 4); // Nov 29, Dec 6, Dec 13, Dec 20

describe('week helpers', () => {
  it('starts weeks on Sunday or Monday', () => {
    expect(weekOf('2026-12-24', 0)).toEqual({ from: '2026-12-20', to: '2026-12-26' });
    expect(weekOf('2026-12-20', 1)).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(weekOf('2026-12-24', 1)).toEqual({ from: '2026-12-21', to: '2026-12-27' });
  });

  it('lists the weeks oldest first, ending with this week', () => {
    expect(sunday.map((w) => w.from)).toEqual([
      '2026-11-29',
      '2026-12-06',
      '2026-12-13',
      '2026-12-20',
    ]);
    expect(shortDate('2026-12-06')).toBe('Dec 6');
    expect(shortDate('2026-11-29')).toBe('Nov 29');
  });
});

describe('weeklyHardSets', () => {
  it('counts per muscle and per week across workouts', () => {
    const stats = weeklyHardSets(
      [
        detail('2026-12-21', [
          { muscle: 'chest', sets: [set('working', 2), set('working', 3), set('working', 0)] },
          { muscle: 'triceps', sets: [set('working', 1)] },
        ]),
        detail('2026-12-23', [{ muscle: 'chest', sets: [set('working', 1)] }]),
        detail('2026-12-15', [{ muscle: 'quads', sets: [set('working', 2), set('working', 2)] }]),
      ],
      sunday,
    );
    expect(stats.map((s) => s.workoutCount)).toEqual([0, 0, 1, 2]);
    expect(stats.map((s) => s.hardSets)).toEqual([0, 0, 2, 5]);
    expect(stats[3]?.byMuscle).toEqual({ chest: 4, triceps: 1 });
    expect(stats[2]?.byMuscle).toEqual({ quads: 2 });
  });

  it('never counts a warm-up, a working set at RIR 4, or one with no RIR', () => {
    const [week] = weeklyHardSets(
      [
        detail('2026-12-21', [
          {
            muscle: 'chest',
            sets: [set('warmup', 0), set('warmup', null), set('working', 4), set('working', null)],
          },
        ]),
      ],
      [weekOf('2026-12-21', 0)],
    );
    expect(week?.hardSets).toBe(0);
    expect(week?.byMuscle).toEqual({});
    expect(week?.noRirSets).toBe(1);
    expect(week?.workoutCount).toBe(1);
  });

  it('puts Saturday and the next Sunday in different weeks', () => {
    const stats = weeklyHardSets(
      [
        detail('2026-12-12', [{ muscle: 'back', sets: [set('working', 1)] }]),
        detail('2026-12-13', [{ muscle: 'back', sets: [set('working', 1)] }]),
      ],
      sunday,
    );
    expect(stats.map((s) => s.hardSets)).toEqual([0, 1, 1, 0]);
  });

  it('puts a Sunday workout in the week that began the Monday before when weeks start on Monday', () => {
    const monday = lastWeeks('2026-12-24', 1, 4); // Nov 30, Dec 7, Dec 14, Dec 21
    const stats = weeklyHardSets(
      [
        detail('2026-12-20', [{ muscle: 'back', sets: [set('working', 1)] }]),
        detail('2026-12-21', [{ muscle: 'back', sets: [set('working', 1)] }]),
      ],
      monday,
    );
    expect(monday[2]?.from).toBe('2026-12-14');
    expect(stats.map((s) => s.hardSets)).toEqual([0, 0, 1, 1]);
  });

  it('leaves out workouts older than the weeks shown, and unfinished ones', () => {
    const stats = weeklyHardSets(
      [
        detail('2026-11-28', [{ muscle: 'chest', sets: [set('working', 1)] }]),
        detail('2026-12-22', [{ muscle: 'chest', sets: [set('working', 1)] }], 'in_progress'),
      ],
      sunday,
    );
    expect(stats.every((s) => s.workoutCount === 0 && s.hardSets === 0)).toBe(true);
  });
});

describe('muscleRows and shades', () => {
  it('sorts by the 4-week total, ties in Muscle-type order, and leaves out zeros', () => {
    const stats = weeklyHardSets(
      [
        detail('2026-12-21', [
          { muscle: 'triceps', sets: [set('working', 1)] },
          { muscle: 'chest', sets: [set('working', 1)] },
          { muscle: 'quads', sets: [set('working', 1), set('working', 1)] },
          { muscle: 'calves', sets: [set('working', 5)] },
        ]),
      ],
      sunday,
    );
    expect(muscleRows(stats).map((r) => [r.muscle, r.total])).toEqual([
      ['quads', 2],
      ['chest', 1],
      ['triceps', 1],
    ]);
  });

  it('shades 0, 1-3, 4-6, 7-9 and 10 or more', () => {
    expect([0, 1, 3, 4, 6, 7, 9, 10, 25].map(shadeOf)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

import type { Muscle, WorkoutDetail } from '../../plugin-api';
import type { Week } from './dates';
import { MUSCLES } from './muscles';

/** A working set at this RIR or lower is a "hard" set (same rule as the History week card). */
const HARD_RIR = 3;

export interface WeekStats {
  week: Week;
  workoutCount: number;
  hardSets: number;
  byMuscle: Partial<Record<Muscle, number>>;
  /** Working sets with no RIR: they can't be called hard or easy, so they aren't counted. */
  noRirSets: number;
}

/**
 * Counts hard sets per week. Only finished workouts count, and a workout belongs to the
 * week holding its `localDate`. Workouts outside every week are left out. Warm-ups never count.
 */
export function weeklyHardSets(
  details: readonly WorkoutDetail[],
  weeks: readonly Week[],
): WeekStats[] {
  const stats: WeekStats[] = weeks.map((week) => ({
    week,
    workoutCount: 0,
    hardSets: 0,
    byMuscle: {},
    noRirSets: 0,
  }));
  for (const { workout, exercises } of details) {
    if (workout.status !== 'finished' || workout.finishedAt === null) continue;
    const target = stats.find(
      (s) => workout.localDate >= s.week.from && workout.localDate <= s.week.to,
    );
    if (!target) continue;
    target.workoutCount += 1;
    for (const { exercise, sets } of exercises) {
      for (const set of sets) {
        if (set.kind !== 'working') continue;
        if (set.rir === null) {
          target.noRirSets += 1;
        } else if (set.rir <= HARD_RIR) {
          target.hardSets += 1;
          const m = exercise.primaryMuscle;
          target.byMuscle[m] = (target.byMuscle[m] ?? 0) + 1;
        }
      }
    }
  }
  return stats;
}

export interface MuscleRow {
  muscle: Muscle;
  counts: number[]; // one per week, same order as the stats
  total: number;
}

/** Muscles with at least one hard set, most first; ties in `Muscle`-type order. */
export function muscleRows(stats: readonly WeekStats[]): MuscleRow[] {
  const rows: MuscleRow[] = [];
  for (const muscle of MUSCLES) {
    const counts = stats.map((s) => s.byMuscle[muscle] ?? 0);
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > 0) rows.push({ muscle, counts, total });
  }
  return rows.sort(
    (a, b) => b.total - a.total || MUSCLES.indexOf(a.muscle) - MUSCLES.indexOf(b.muscle),
  );
}

/** 0 for none, then 1 (1 to 3), 2 (4 to 6), 3 (7 to 9), 4 (10 or more). */
export function shadeOf(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 3) return 1;
  if (count <= 6) return 2;
  if (count <= 9) return 3;
  return 4;
}

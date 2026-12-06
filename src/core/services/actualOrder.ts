import type { WorkoutExercise, WorkoutSet } from '../model/types';

/**
 * The workout's exercises in the order they were done: by the `createdAt` of each one's
 * earliest set, earliest first; ties keep planned order; exercises with no sets follow, in
 * planned order. `rows` must be in planned order (sorted by `order`).
 */
export function actualOrder(
  rows: readonly WorkoutExercise[],
  sets: readonly WorkoutSet[],
): WorkoutExercise[] {
  const first = new Map<string, number>();
  for (const s of sets) {
    const t = Date.parse(s.createdAt);
    const seen = first.get(s.workoutExerciseId);
    if (seen === undefined || t < seen) first.set(s.workoutExerciseId, t);
  }
  return rows
    .map((row, planned) => ({ row, planned, at: first.get(row.id) }))
    .sort((a, b) => {
      if (a.at === undefined && b.at === undefined) return a.planned - b.planned;
      if (a.at === undefined) return 1;
      if (b.at === undefined) return -1;
      return a.at - b.at || a.planned - b.planned;
    })
    .map((x) => x.row);
}

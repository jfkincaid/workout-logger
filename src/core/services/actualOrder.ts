import type { WorkoutExercise, WorkoutSet } from '../model/types';

/**
 * The workout's exercises in the order they were done: by the earliest `createdAt` among each
 * one's sets and cardio pieces, earliest first; ties keep planned order; exercises with neither
 * follow, in planned order. `rows` must be in planned order (sorted by `order`).
 */
export function actualOrder(
  rows: readonly WorkoutExercise[],
  sets: readonly WorkoutSet[],
): WorkoutExercise[] {
  const first = new Map<string, number>();
  const note = (workoutExerciseId: string, createdAt: string): void => {
    const t = Date.parse(createdAt);
    const seen = first.get(workoutExerciseId);
    if (seen === undefined || t < seen) first.set(workoutExerciseId, t);
  };
  for (const s of sets) note(s.workoutExerciseId, s.createdAt);
  for (const row of rows) {
    for (const piece of row.pieces ?? []) note(row.id, piece.createdAt);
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

import type { HistoryQuery, LocalDate } from '../../plugin-api';

export const SETS_CSV_HEADER = [
  'date',
  'workout_start',
  'time_zone',
  'workout_name',
  'exercise',
  'equipment',
  'primary_muscle',
  'exercise_order',
  'set_order',
  'set_kind',
  'weight',
  'weight_unit',
  'weight_means',
  'sides',
  'reps',
  'rir',
  'completed_at',
  'logged_at',
  'workout_id',
  'exercise_id',
  'set_id',
  'workout_paused_seconds',
  'workout_end',
  'session_effort',
  'session_effort_at',
  'exercise_note',
] as const;

/** Total paused time of a workout in whole seconds; 0 when never paused. */
function pausedSeconds(workout: {
  finishedAt: string | null;
  pauses: ReadonlyArray<{ startedAt: string; endedAt: string | null }>;
}): number {
  let ms = 0;
  for (const p of workout.pauses) {
    const end = p.endedAt ?? workout.finishedAt;
    if (end !== null) ms += Math.max(0, Date.parse(end) - Date.parse(p.startedAt));
  }
  return Math.round(ms / 1000);
}

/** One CSV field, quoted per RFC 4180 only when it needs it. */
export function csvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvLine(fields: ReadonlyArray<string | number | null | undefined>): string {
  return fields.map(csvField).join(',');
}

/** One row per set of every finished workout, oldest first. UTF-8, no byte order mark, \r\n line ends. */
export async function buildSetsCsv(args: {
  history: HistoryQuery;
  from?: LocalDate;
  to?: LocalDate;
}): Promise<Blob> {
  const { history, from, to } = args;
  const lines: string[] = [csvLine(SETS_CSV_HEADER)];
  const summaries = await history.listWorkouts({ from, to, order: 'oldest' });
  for (const { workout: listed } of summaries) {
    const detail = await history.getWorkout(listed.id);
    if (!detail || detail.workout.status !== 'finished') continue;
    const { workout } = detail;
    for (const { workoutExercise, exercise, sets } of detail.exercises) {
      for (const set of sets) {
        lines.push(
          csvLine([
            workout.localDate,
            workout.startedAt,
            workout.timeZone,
            workout.name ?? '',
            exercise.name,
            exercise.equipment,
            exercise.primaryMuscle,
            workoutExercise.order,
            set.order,
            set.kind,
            set.weight,
            set.weightUnit,
            exercise.weightMeans ?? 'total',
            exercise.sides ?? 'bilateral',
            set.reps,
            set.rir,
            set.completedAt,
            set.createdAt,
            workout.id,
            exercise.id,
            set.id,
            pausedSeconds(workout),
            workout.finishedAt,
            workout.sessionEffort,
            workout.sessionEffortAt,
            workoutExercise.notes ?? '',
          ]),
        );
      }
    }
  }
  return new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/csv' });
}

export function setsCsvFileName(nowMs: number): string {
  const d = new Date(nowMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `workout-logger-sets-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.csv`;
}

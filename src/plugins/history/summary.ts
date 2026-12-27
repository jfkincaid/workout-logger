import type { CardioPiece, HistoryQuery, LocalDate, Muscle, WorkoutDetail } from '../../plugin-api';

/** Every muscle, in the order of the `Muscle` type (used for tie-breaks). */
export const MUSCLES: readonly Muscle[] = [
  'chest',
  'back',
  'lats',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
  'full_body',
  'other',
];

/** A working set at this RIR or lower is a "hard" set (Joel, 2026-12-06). */
const HARD_RIR = 3;

export interface Totals {
  workoutCount: number;
  durationSeconds: number; // sum of finished workouts' durations
  exerciseCount: number; // workout exercises (session card)
  workingSetCount: number;
  volumeLb: number; // rounded to a whole number
  hardSets: number;
  hasRir: boolean; // some working set in scope has an RIR
  hardSetsByMuscle: [Muscle, number][]; // most first, ties in Muscle-type order, zeros left out
  cardioSeconds: number; // sum of every cardio piece's time
  cardioMiles: number; // pieces with a distance in miles, rounded to 0.1
}

export interface Week {
  from: LocalDate;
  to: LocalDate;
}

/** Whole seconds from start to finish, less the paused time. Never below 0. */
export function workoutSeconds(workout: {
  startedAt: string;
  finishedAt: string | null;
  pauses: ReadonlyArray<{ startedAt: string; endedAt: string | null }>;
}): number {
  if (workout.finishedAt === null) return 0;
  const end = Date.parse(workout.finishedAt);
  let paused = 0;
  for (const p of workout.pauses) {
    paused += Math.max(
      0,
      (p.endedAt === null ? end : Date.parse(p.endedAt)) - Date.parse(p.startedAt),
    );
  }
  return Math.max(0, Math.round((end - Date.parse(workout.startedAt) - paused) / 1000));
}

/** Time and distance of cardio pieces; a piece with no distance adds no miles. */
export function pieceTotals(pieces: readonly Readonly<CardioPiece>[]): {
  seconds: number;
  miles: number;
} {
  let seconds = 0;
  let miles = 0;
  for (const piece of pieces) {
    seconds += piece.seconds;
    if (piece.distance !== null && piece.distanceUnit === 'mi') miles += piece.distance;
  }
  return { seconds, miles: Math.round(miles * 10) / 10 };
}

/** 1800 s and 2.1 mi becomes '30 min · 2.1 mi'; no distance leaves the miles out. */
export function cardioLabel(seconds: number, miles: number): string {
  const time = seconds < 30 ? '<1 min' : `${Math.round(seconds / 60)} min`;
  return miles > 0 ? `${time} · ${miles} mi` : time;
}

/** Sums finished workouts only; warm-ups never count. */
export function totals(
  details: readonly WorkoutDetail[],
  convert: HistoryQuery['convertWeight'],
): Totals {
  let workoutCount = 0;
  let durationSeconds = 0;
  let exerciseCount = 0;
  let workingSetCount = 0;
  let volume = 0;
  let hardSets = 0;
  let hasRir = false;
  const byMuscle = new Map<Muscle, number>();
  const pieces: Readonly<CardioPiece>[] = [];

  for (const { workout, exercises } of details) {
    if (workout.status !== 'finished' || workout.finishedAt === null) continue;
    workoutCount += 1;
    durationSeconds += workoutSeconds(workout);
    exerciseCount += exercises.length;
    for (const { workoutExercise, exercise, sets } of exercises) {
      pieces.push(...(workoutExercise.pieces ?? []));
      const loadFactor = exercise.weightMeans === 'each' ? 2 : 1;
      const repFactor = exercise.sides === 'unilateral' ? 2 : 1;
      for (const set of sets) {
        if (set.kind !== 'working') continue;
        workingSetCount += 1;
        const weightLb =
          set.weightUnit === 'lb' ? set.weight : convert(set.weight, set.weightUnit, 'lb');
        volume += weightLb * loadFactor * set.reps * repFactor;
        if (set.rir !== null) {
          hasRir = true;
          if (set.rir <= HARD_RIR) {
            hardSets += 1;
            byMuscle.set(exercise.primaryMuscle, (byMuscle.get(exercise.primaryMuscle) ?? 0) + 1);
          }
        }
      }
    }
  }

  const hardSetsByMuscle = [...byMuscle.entries()]
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || MUSCLES.indexOf(a[0]) - MUSCLES.indexOf(b[0]));

  const cardio = pieceTotals(pieces);

  return {
    workoutCount,
    durationSeconds,
    exerciseCount,
    workingSetCount,
    volumeLb: Math.round(volume),
    hardSets,
    hasRir,
    hardSetsByMuscle,
    cardioSeconds: cardio.seconds,
    cardioMiles: cardio.miles,
  };
}

const DAY_MS = 86_400_000;

function parse(date: LocalDate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function format(ms: number): LocalDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The 7 days holding `today`, starting on `weekStartsOn` (0 = Sunday, 1 = Monday). */
export function weekOf(today: LocalDate, weekStartsOn: 0 | 1): Week {
  const ms = parse(today);
  const back = (new Date(ms).getUTCDay() - weekStartsOn + 7) % 7;
  const from = ms - back * DAY_MS;
  return { from: format(from), to: format(from + 6 * DAY_MS) };
}

/** The full 7 days before `week`. */
export function previousWeek(week: Week): Week {
  const from = parse(week.from) - 7 * DAY_MS;
  return { from: format(from), to: format(from + 6 * DAY_MS) };
}

/** 'lower_back' becomes 'Lower back'. */
export function muscleLabel(m: Muscle): string {
  const text = m.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** 18420 becomes '18,420 lb'. */
export function volumeLabel(lb: number): string {
  return `${Math.round(lb).toLocaleString('en-US')} lb`;
}

/** Today's date on the phone's clock, as YYYY-MM-DD (copy of the calendar's helper). */
export function localDateOf(ms: number): LocalDate {
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

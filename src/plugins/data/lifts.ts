import type { Exercise, LocalDate, WorkoutDetail, WorkoutSet } from '../../plugin-api';

/** How many of an exercise's latest sessions the Lifts card shows. */
export const SESSIONS_SHOWN = 6;

/** The best set of one session, with its estimated max (used for ranking and the line only). */
export interface BestSet {
  weight: number;
  reps: number;
  max: number;
}

export interface LiftSession {
  date: LocalDate;
  best: BestSet;
}

export interface LiftRow {
  exercise: Readonly<Exercise>;
  /** Up to the last 6 sessions that have a best set, oldest first. */
  sessions: LiftSession[];
  /** How the last two sessions compare, in words. */
  note: string;
}

/** Epley, from weight and reps plus reps in reserve. Never shown as a number. */
export function estimatedMax(weight: number, reps: number, rir: number): number {
  return weight * (1 + (reps + rir) / 30);
}

/**
 * The working set with the highest estimated max, among those with a recorded RIR and a weight
 * above 0. A tie goes to the earlier set. Null when no set qualifies.
 */
export function bestSet(sets: ReadonlyArray<Readonly<WorkoutSet>>): BestSet | null {
  let best: BestSet | null = null;
  for (const s of sets) {
    if (s.kind !== 'working' || s.rir === null || !(s.weight > 0)) continue;
    const max = estimatedMax(s.weight, s.reps, s.rir);
    if (best === null || max > best.max) best = { weight: s.weight, reps: s.reps, max };
  }
  return best;
}

const clean = (n: number): number => Number(n.toFixed(2));
const reps = (n: number, word: 'more' | 'fewer'): string =>
  `${n} ${word} ${n === 1 ? 'rep' : 'reps'}`;

/** A plain comparison of two sessions' best sets. A lighter day gets no judgment. */
export function progressNote(
  previous: BestSet,
  latest: BestSet,
  exercise: Pick<Exercise, 'weightMeans'>,
): string {
  if (latest.weight > previous.weight) {
    const each = exercise.weightMeans === 'each' ? ' each' : '';
    return `Up ${clean(latest.weight - previous.weight)} lb${each}`;
  }
  if (latest.weight < previous.weight) return 'Lighter than last time';
  if (latest.reps > previous.reps)
    return `Same weight, ${reps(latest.reps - previous.reps, 'more')}`;
  if (latest.reps < previous.reps) {
    return `Same weight, ${reps(previous.reps - latest.reps, 'fewer')}`;
  }
  return 'Same as last time';
}

interface Collected {
  exercise: Readonly<Exercise>;
  sessions: LiftSession[];
  workoutsDone: number; // workouts with at least one working set of it
  loaded: boolean; // any working set above 0 lb
  lastIndex: number; // position (in date order) of the newest session with a best set
}

function collect(details: readonly WorkoutDetail[]): Collected[] {
  // Oldest first by date; equal dates keep the order they came in.
  const ordered = [...details].sort((a, b) =>
    a.workout.localDate.localeCompare(b.workout.localDate),
  );
  const byExercise = new Map<string, Collected>();
  ordered.forEach((d, index) => {
    const setsHere = new Map<string, { exercise: Readonly<Exercise>; sets: WorkoutSet[] }>();
    for (const e of d.exercises) {
      const entry = setsHere.get(e.exercise.id) ?? { exercise: e.exercise, sets: [] };
      entry.sets.push(...e.sets);
      setsHere.set(e.exercise.id, entry);
    }
    for (const [id, { exercise, sets }] of setsHere) {
      const working = sets.filter((s) => s.kind === 'working');
      if (working.length === 0) continue;
      const c = byExercise.get(id) ?? {
        exercise,
        sessions: [],
        workoutsDone: 0,
        loaded: false,
        lastIndex: -1,
      };
      c.exercise = exercise;
      c.workoutsDone += 1;
      if (working.some((s) => s.weight > 0)) c.loaded = true;
      const best = bestSet(working);
      if (best !== null) {
        c.sessions.push({ date: d.workout.localDate, best });
        c.lastIndex = index;
      }
      byExercise.set(id, c);
    }
  });
  return [...byExercise.values()];
}

/**
 * The exercises done with a best set in at least 2 of the given workouts, the one done most
 * recently first, each with its last 6 sessions.
 */
export function liftRows(details: readonly WorkoutDetail[]): LiftRow[] {
  return collect(details)
    .filter((c) => c.sessions.length >= 2)
    .sort((a, b) => b.lastIndex - a.lastIndex)
    .map((c) => {
      const sessions = c.sessions.slice(-SESSIONS_SHOWN);
      const latest = sessions[sessions.length - 1] as LiftSession;
      const previous = sessions[sessions.length - 2] as LiftSession;
      return {
        exercise: c.exercise,
        sessions,
        note: progressNote(previous.best, latest.best, c.exercise),
      };
    });
}

/** True when an exercise done in 2 or more workouts was left out only because it has no load. */
export function bodyWeightLeftOut(details: readonly WorkoutDetail[]): boolean {
  return collect(details).some((c) => c.workoutsDone >= 2 && !c.loaded);
}

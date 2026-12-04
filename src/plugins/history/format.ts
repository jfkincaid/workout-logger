import type { LocalDate, WorkoutSet } from '../../plugin-api';
import { setText, type LoadingLike } from '../../ui';

/** "2026-11" from a local date, used to group workouts by month. */
export const monthKey = (date: LocalDate): string => date.slice(0, 7);

/** "November 2026" for a month key. Uses noon UTC so the month never shifts. */
export function monthLabel(key: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${key}-15T12:00:00Z`));
}

/** "Sun, Nov 30" (or with the year when `withYear`). */
export function dayLabel(date: LocalDate, withYear = false): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(new Date(`${date}T12:00:00Z`));
}

/** "52 min", or "1 h 05 min" from one hour up; empty while unknown. */
export function durationLabel(seconds: number | null): string {
  if (seconds === null) return '';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** "185 × 8 RIR 2"; warm-ups are marked with a leading "W". */
export function setLabel(set: Readonly<WorkoutSet>, exercise: LoadingLike = {}): string {
  const body = `${setText(set.weight, set.reps, exercise)}${set.rir === null ? '' : ` RIR ${set.rir}`}`;
  return set.kind === 'warmup' ? `W ${body}` : body;
}

export function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return [...groups];
}

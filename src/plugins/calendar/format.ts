import type { LocalDate } from '../../plugin-api';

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

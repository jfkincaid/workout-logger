import type { IsoDateTime, LocalDate } from './types';

/** A function that returns "now". Tests pass a fixed one. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export function nowIso(clock: Clock = systemClock): IsoDateTime {
  return clock().toISOString();
}

/** The phone's current IANA time zone, e.g. "America/New_York". */
export function currentTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The calendar day (YYYY-MM-DD) of an instant in the given time zone. */
export function localDateOf(iso: IsoDateTime, timeZone: string): LocalDate {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${iso}`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Whole seconds as "m:ss", or "h:mm:ss" from one hour up. Negative values show as 0:00. */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(sec)}` : `${m}:${pad2(sec)}`;
}

/** Seconds between two ISO times (never negative). */
export function secondsBetween(startIso: IsoDateTime, endIso: IsoDateTime): number {
  return Math.max(0, Math.floor((Date.parse(endIso) - Date.parse(startIso)) / 1000));
}

/** A local date like "Sun, Nov 30, 2026". Uses noon UTC so the day never shifts. */
export function formatLocalDate(date: LocalDate): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

/** A clock time like "2:05 PM" in the given time zone. */
export function formatTimeOfDay(iso: IsoDateTime, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

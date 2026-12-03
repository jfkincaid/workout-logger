import type { IsoDateTime } from '../../core/model/types';

/** The wall-clock fields of a moment in a time zone, as if they were UTC. */
function wallClockAsUtc(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** `2026-11-30T09:00`, the format of a datetime-local field, in the workout's own time zone. */
export function toLocalInput(iso: IsoDateTime, timeZone: string): string {
  const d = new Date(wallClockAsUtc(Date.parse(iso), timeZone));
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  );
}

/** Turns a datetime-local value typed in `timeZone` back into an ISO time; null if it is empty or bad. */
export function fromLocalInput(value: string, timeZone: string): IsoDateTime | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  if (Number.isNaN(guess)) return null;
  // Two passes settle the offset, including across a daylight saving change.
  let t = guess - (wallClockAsUtc(guess, timeZone) - guess);
  t = guess - (wallClockAsUtc(t, timeZone) - t);
  return new Date(t).toISOString();
}

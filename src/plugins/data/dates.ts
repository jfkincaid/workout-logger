import type { LocalDate } from '../../plugin-api';

export interface Week {
  from: LocalDate;
  to: LocalDate;
}

const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parse(date: LocalDate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function format(ms: number): LocalDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today's date on the phone's clock, as YYYY-MM-DD (copy of History's helper). */
export function localDateOf(ms: number): LocalDate {
  const d = new Date(ms);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The 7 days holding `today`, starting on `weekStartsOn` (0 = Sunday, 1 = Monday). */
export function weekOf(today: LocalDate, weekStartsOn: 0 | 1): Week {
  const ms = parse(today);
  const back = (new Date(ms).getUTCDay() - weekStartsOn + 7) % 7;
  const from = ms - back * DAY_MS;
  return { from: format(from), to: format(from + 6 * DAY_MS) };
}

/** The `count` weeks ending with the week that holds `today`, oldest first. */
export function lastWeeks(today: LocalDate, weekStartsOn: 0 | 1, count: number): Week[] {
  const current = parse(weekOf(today, weekStartsOn).from);
  return Array.from({ length: count }, (_, i) => {
    const from = current - (count - 1 - i) * 7 * DAY_MS;
    return { from: format(from), to: format(from + 6 * DAY_MS) };
  });
}

/** '2026-12-06' becomes 'Dec 6'. */
export function shortDate(date: LocalDate): string {
  const [, m, d] = date.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1] ?? ''} ${d ?? 1}`;
}

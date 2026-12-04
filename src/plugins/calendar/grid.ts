import type { LocalDate } from '../../plugin-api';

export interface Month {
  year: number;
  /** 1 to 12 */
  month: number;
}

const pad = (n: number): string => String(n).padStart(2, '0');

export const toLocalDate = (year: number, month: number, day: number): LocalDate =>
  `${year}-${pad(month)}-${pad(day)}`;

export function daysInMonth({ year, month }: Month): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addMonths({ year, month }: Month, delta: number): Month {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export const monthOf = (date: LocalDate): Month => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)),
});

export const monthRange = (m: Month): { from: LocalDate; to: LocalDate } => ({
  from: toLocalDate(m.year, m.month, 1),
  to: toLocalDate(m.year, m.month, daysInMonth(m)),
});

/** Weekday labels starting on the chosen first day of the week. */
export function weekdayLabels(weekStartsOn: 0 | 1): string[] {
  const all = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return [...all.slice(weekStartsOn), ...all.slice(0, weekStartsOn)];
}

/** The month as weeks of 7 cells; `null` pads the days before the 1st and after the last day. */
export function monthGrid(m: Month, weekStartsOn: 0 | 1): (LocalDate | null)[][] {
  const firstWeekday = new Date(Date.UTC(m.year, m.month - 1, 1)).getUTCDay();
  const lead = (firstWeekday - weekStartsOn + 7) % 7;
  const cells: (LocalDate | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth(m); day += 1) cells.push(toLocalDate(m.year, m.month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (LocalDate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Today's date on the phone's clock, as YYYY-MM-DD. */
export function localDateOf(ms: number): LocalDate {
  const d = new Date(ms);
  return toLocalDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

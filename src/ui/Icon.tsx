import type { JSX } from 'preact';

export type IconName =
  | 'log'
  | 'routines'
  | 'more'
  | 'plus'
  | 'minus'
  | 'close'
  | 'check'
  | 'up'
  | 'down'
  | 'calendar'
  | 'history'
  | 'chart';

const PATHS: Record<IconName, string> = {
  log: 'M4 12h3l2-6 4 12 2-6h5',
  routines: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5L20 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  calendar: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  history: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
};

/** Every icon name, taken from PATHS so a new icon is listed automatically. */
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export interface IconProps {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 24 }: IconProps): JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

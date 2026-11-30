import type { IconName } from '../ui';

export interface NavTab {
  id: string;
  label: string;
  path: string;
  /** Lower comes first. Core tabs use 0, 10 and 90 so plugin tabs fit between. */
  order: number;
  icon: IconName;
}

export const CORE_TABS: readonly NavTab[] = [
  { id: 'log', label: 'Log', path: '/log', order: 0, icon: 'log' },
  { id: 'routines', label: 'Routines', path: '/routines', order: 10, icon: 'routines' },
  { id: 'more', label: 'More', path: '/more', order: 90, icon: 'more' },
];

// Core tabs plus any plugin tabs, sorted by order (ties keep their given order).
export function buildTabs(pluginTabs: readonly NavTab[] = []): NavTab[] {
  return [...CORE_TABS, ...pluginTabs].sort((a, b) => a.order - b.order);
}

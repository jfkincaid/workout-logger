import type { NavTabDef } from '../plugin-api';
import type { Registered } from '../plugin-host/extensionPoints';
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

/** The bottom bar never shows more than this many tabs, More included. */
export const MAX_TABS = 5;

const ICONS: readonly IconName[] = ['log', 'routines', 'more', 'plus', 'minus', 'close', 'check'];

// Core tabs plus any plugin tabs, sorted by order (ties keep their given order).
export function buildTabs(pluginTabs: readonly NavTab[] = []): NavTab[] {
  return [...CORE_TABS, ...pluginTabs].sort((a, b) => a.order - b.order);
}

export function pluginScreenPath(pluginId: string, screenId: string): string {
  return `/p/${encodeURIComponent(pluginId)}/${encodeURIComponent(screenId)}`;
}

/** A plugin's tab as a bar tab. An unknown icon name falls back to the "more" dots. */
export function toNavTab({ pluginId, def }: Registered<NavTabDef>): NavTab {
  const icon = ICONS.find((name) => name === def.icon) ?? 'more';
  return {
    id: `${pluginId}:${def.id}`,
    label: def.label,
    path: pluginScreenPath(pluginId, def.screenId),
    order: def.order,
    icon,
  };
}

export interface NavLayout {
  /** In the bottom bar, left to right. More is always last. */
  bar: NavTab[];
  /** Plugin tabs that did not fit; the More screen lists them. */
  overflow: NavTab[];
}

/** Fits at most MAX_TABS tabs in the bar. Core tabs always stay; plugin tabs fill the room, lowest `order` first. */
export function layoutTabs(pluginTabs: readonly NavTab[] = []): NavLayout {
  const room = Math.max(0, MAX_TABS - CORE_TABS.length);
  const ordered = [...pluginTabs].sort((a, b) => a.order - b.order);
  const shown = ordered.slice(0, room);
  const core = buildTabs(shown).filter((t) => t.id !== 'more');
  const more = CORE_TABS.filter((t) => t.id === 'more');
  return { bar: [...core, ...more], overflow: ordered.slice(room) };
}

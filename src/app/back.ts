import type { NavTab } from './nav';
import { hasAppHistory, navigate, type Route } from './router';

export interface BackTarget {
  /** Where to go when there's no earlier screen in this app session (or always, if `useHistory` is false). */
  fallback: string;
  /** True: go to the previous screen when `hasAppHistory()`; false: always go to `fallback`. */
  useHistory: boolean;
}

/** Null on a tab root: nothing to go back to. */
export function backTarget(route: Route, barTabs: readonly NavTab[]): BackTarget | null {
  switch (route.name) {
    case 'log':
    case 'routines':
    case 'more':
      return null;
    case 'workout':
      return { fallback: '/log', useHistory: true };
    case 'exercise':
      return { fallback: '/library', useHistory: true };
    case 'routine':
      return { fallback: '/routines', useHistory: false };
    case 'library':
    case 'settings':
    case 'help':
      return { fallback: '/more', useHistory: false };
    case 'plugin': {
      const path = `/p/${encodeURIComponent(route.pluginId)}/${encodeURIComponent(route.screenId)}`;
      if (route.rest === '' && barTabs.some((t) => t.path === path)) return null;
      const own = barTabs.find((t) => t.id.startsWith(`${route.pluginId}:`));
      return { fallback: own ? own.path : '/more', useHistory: true };
    }
  }
}

/** Goes to the previous screen, or to the target's fallback. */
export function goBack(target: BackTarget): void {
  if (target.useHistory && hasAppHistory()) window.history.back();
  else navigate(target.fallback);
}

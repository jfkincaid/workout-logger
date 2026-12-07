import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'log' }
  | { name: 'routines' }
  | { name: 'routine'; id: string }
  | { name: 'workout'; id: string }
  | { name: 'library' }
  | { name: 'exercise'; id: string }
  | { name: 'settings' }
  | { name: 'help' }
  | { name: 'more' }
  | { name: 'plugin'; pluginId: string; screenId: string; rest: string };

export const DEFAULT_PATH = '/log';
const FALLBACK: Route = { name: 'log' };

// Turns a location hash like "#/routines/abc" into a Route. Unknown paths go to the log screen.
export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '').split('?')[0] ?? '';
  const parts = path.split('/').filter((p) => p !== '');
  const decoded = parts.map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p;
    }
  });
  const [first, second, third, ...rest] = decoded;
  const count = decoded.length;

  switch (first) {
    case 'log':
      return count === 1 ? { name: 'log' } : FALLBACK;
    case 'routines':
      if (count === 1) return { name: 'routines' };
      return count === 2 && second ? { name: 'routine', id: second } : FALLBACK;
    case 'workout':
      return count === 2 && second ? { name: 'workout', id: second } : FALLBACK;
    case 'library':
      if (count === 1) return { name: 'library' };
      return count === 2 && second ? { name: 'exercise', id: second } : FALLBACK;
    case 'settings':
      return count === 1 ? { name: 'settings' } : FALLBACK;
    case 'help':
      return count === 1 ? { name: 'help' } : FALLBACK;
    case 'more':
      return count === 1 ? { name: 'more' } : FALLBACK;
    case 'p':
      return second && third
        ? { name: 'plugin', pluginId: second, screenId: third, rest: rest.join('/') }
        : FALLBACK;
    default:
      return FALLBACK;
  }
}

// The tab path a route belongs under (for highlighting the nav).
export function routePath(route: Route): string {
  switch (route.name) {
    case 'log':
    case 'workout':
      return '/log';
    case 'routines':
    case 'routine':
      return '/routines';
    case 'plugin':
      return `/p/${route.pluginId}/${route.screenId}`;
    default:
      return '/more';
  }
}

export function navigate(path: string): void {
  window.location.hash = `#${path}`;
}

let routeChanges = 0;
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    routeChanges += 1;
  });
}

/** True once the app has moved from one route to another since it opened (a reload starts again). */
export function hasAppHistory(): boolean {
  return routeChanges > 0;
}

/** Test helper: forget the route changes seen so far. */
export function resetAppHistory(): void {
  routeChanges = 0;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = (): void => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    // Preact may run this cleanup from a timer after a test file's jsdom has closed,
    // when `window` no longer exists; there is nothing left to remove then.
    return () => {
      if (typeof window !== 'undefined') window.removeEventListener('hashchange', onChange);
    };
  }, []);
  return route;
}

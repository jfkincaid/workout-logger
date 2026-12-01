import { useEffect, useRef, useState } from 'preact/hooks';
import type { CoreEventName } from '../../core/events/types';
import { useCore } from '../coreContext';

export interface QueryState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | undefined;
}

/**
 * Runs `fn` and runs it again when `deps` change or when any event in `options.events` fires.
 * Keeps the last result on screen while it reloads. Ignores results that arrive out of date.
 */
export function useQuery<T>(
  fn: () => Promise<T>,
  deps: readonly unknown[],
  options: { events?: readonly CoreEventName[] } = {},
): QueryState<T> {
  const core = useCore();
  const [state, setState] = useState<QueryState<T>>({
    data: undefined,
    loading: true,
    error: undefined,
  });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const eventsKey = (options.events ?? []).join(',');

  useEffect(() => {
    let alive = true;
    let run = 0;
    const load = (): void => {
      const mine = ++run;
      setState((s) => (s.loading ? s : { ...s, loading: true }));
      fnRef.current().then(
        (data) => {
          if (alive && mine === run) setState({ data, loading: false, error: undefined });
        },
        (e: unknown) => {
          if (alive && mine === run) {
            setState((s) => ({
              data: s.data,
              loading: false,
              error: e instanceof Error ? e : new Error(String(e)),
            }));
          }
        },
      );
    };
    load();
    const names = eventsKey === '' ? [] : (eventsKey.split(',') as CoreEventName[]);
    const disposers = names.map((name) => core.events.on(name, load));
    return () => {
      alive = false;
      for (const dispose of disposers) dispose();
    };
  }, [core, eventsKey, ...deps]);

  return state;
}

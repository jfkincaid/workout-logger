import { useEffect, useState } from 'preact/hooks';
import type { PluginContext } from '../../plugin-api';

/** A number that goes up whenever workouts or data change, so the screen can reload. */
export function useRefresh(ctx: PluginContext): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = (): void => setVersion((v) => v + 1);
    const disposers = [
      ctx.events.on('workout.finished', bump),
      ctx.events.on('workout.reopened', bump),
      ctx.events.on('workout.edited', bump),
      ctx.events.on('workout.deleted', bump),
      ctx.events.on('data.restored', bump),
    ];
    return () => disposers.forEach((dispose) => dispose());
  }, [ctx]);
  return version;
}

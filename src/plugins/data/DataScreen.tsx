import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { ScreenProps, WorkoutDetail } from '../../plugin-api';
import { lastWeeks, localDateOf, type Week } from './dates';
import { HardSetsCard } from './HardSetsCard';
import { LiftsCard } from './LiftsCard';
import { useRefresh } from './useRefresh';
import './data.css';

/** Weeks read in one go: the Lifts card uses all 12; the hard sets card shows the last 4. */
const READ_WEEKS = 12;
const SHOWN_WEEKS = 4;

interface Loaded {
  details: WorkoutDetail[];
  weeks: Week[]; // the weeks shown, oldest first
}

export function DataScreen({ ctx }: ScreenProps): JSX.Element {
  const [data, setData] = useState<Loaded | null>(null);
  const version = useRefresh(ctx);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { weekStartsOn } = await ctx.settings.core();
        const all = lastWeeks(localDateOf(ctx.platform.now()), weekStartsOn, READ_WEEKS);
        const first = all[0];
        const last = all[all.length - 1];
        if (!first || !last) return;
        const list = await ctx.history.listWorkouts({
          from: first.from,
          to: last.to,
          order: 'oldest',
        });
        const found = await Promise.all(list.map((s) => ctx.history.getWorkout(s.workout.id)));
        if (live) {
          setData({
            details: found.filter((d): d is WorkoutDetail => d !== null),
            weeks: all.slice(-SHOWN_WEEKS),
          });
        }
      } catch {
        if (live) setData(null);
      }
    })();
    return () => {
      live = false;
    };
  }, [ctx, version]);

  return (
    <div class="data">
      <h1 class="data__heading">Data</h1>
      {data === null ? (
        <p class="data__empty">Loading…</p>
      ) : (
        <>
          <HardSetsCard details={data.details} weeks={data.weeks} />
          <LiftsCard details={data.details} />
        </>
      )}
    </div>
  );
}

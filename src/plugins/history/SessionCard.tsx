import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { SlotProps } from '../../plugin-api';
import { durationLabel } from './format';
import { MuscleLine, Tiles } from './SummaryTiles';
import { cardioLabel, totals as sumUp, type Totals } from './summary';
import { useRefresh } from './useRefresh';

/** Sums up one finished workout, at the top of its detail screen (task 37g). */
export function SessionCard({ ctx, workoutId }: SlotProps): JSX.Element | null {
  const version = useRefresh(ctx);
  const [sum, setSum] = useState<Totals | null>(null);

  useEffect(() => {
    let live = true;
    if (workoutId === undefined) return;
    void (async () => {
      const next = await ctx.history
        .getWorkout(workoutId)
        .then((detail) => (detail ? sumUp([detail], ctx.history.convertWeight) : null))
        .catch(() => null);
      if (live) setSum(next);
    })();
    return () => {
      live = false;
    };
  }, [ctx, workoutId, version]);

  if (sum === null || sum.workoutCount === 0) return null;
  const head = [
    durationLabel(sum.durationSeconds),
    `${sum.exerciseCount} ${sum.exerciseCount === 1 ? 'exercise' : 'exercises'}`,
    sum.workingSetCount > 0
      ? `${sum.workingSetCount} working ${sum.workingSetCount === 1 ? 'set' : 'sets'}`
      : null,
    sum.cardioSeconds > 0 ? `Cardio ${cardioLabel(sum.cardioSeconds, sum.cardioMiles)}` : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
  return (
    <section class="summary" aria-label="Session summary">
      <p class="summary__head">{head}</p>
      {/* A cardio-only workout has no hard sets or volume to show. */}
      {sum.workingSetCount === 0 && sum.cardioSeconds > 0 ? null : <Tiles now={sum} />}
      <MuscleLine totals={sum} />
    </section>
  );
}

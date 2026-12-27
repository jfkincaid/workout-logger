import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { LocalDate, PluginContext, WorkoutDetail } from '../../plugin-api';
import { dayLabel, durationLabel } from './format';
import { Tiles } from './SummaryTiles';
import {
  cardioLabel,
  localDateOf,
  muscleLabel,
  previousWeek,
  totals as sumUp,
  weekOf,
  type Totals,
  type Week,
} from './summary';

interface Loaded {
  week: Week;
  now: Totals;
  last: Totals;
}

async function load(ctx: PluginContext, week: Week): Promise<WorkoutDetail[]> {
  const list = await ctx.history.listWorkouts({ from: week.from, to: week.to });
  const details = await Promise.all(list.map((s) => ctx.history.getWorkout(s.workout.id)));
  return details.filter((d): d is WorkoutDetail => d !== null);
}

const minutes = (seconds: number): string => (seconds > 0 ? cardioLabel(seconds, 0) : '0 min');

const short = (d: LocalDate): string => dayLabel(d).replace(/^\w+, /, '');

/** This week against last week: hard sets, volume and a bar per muscle (task 37g). */
export function WeekCard({
  ctx,
  version,
}: {
  ctx: PluginContext;
  version: number;
}): JSX.Element | null {
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const { weekStartsOn } = await ctx.settings.core();
        const week = weekOf(localDateOf(ctx.platform.now()), weekStartsOn);
        const [thisWeek, lastWeek] = await Promise.all([
          load(ctx, week),
          load(ctx, previousWeek(week)),
        ]);
        const convert = ctx.history.convertWeight;
        if (live) setData({ week, now: sumUp(thisWeek, convert), last: sumUp(lastWeek, convert) });
      } catch {
        if (live) setData(null);
      }
    })();
    return () => {
      live = false;
    };
  }, [ctx, version]);

  if (data === null || (data.now.workoutCount === 0 && data.last.workoutCount === 0)) return null;
  const { week, now, last } = data;
  const top = now.hardSetsByMuscle[0]?.[1] ?? 1;
  return (
    <section class="summary" aria-label="Week summary">
      <div class="summary__title">
        <h2>This week</h2>
        <span class="summary__sub">
          {short(week.from)} to {short(week.to)}
        </span>
      </div>
      <Tiles now={now} last={last} />
      {now.cardioSeconds > 0 || last.cardioSeconds > 0 ? (
        <p class="summary__sub summary__cardio">
          Cardio: {minutes(now.cardioSeconds)} this week, {minutes(last.cardioSeconds)} last week
        </p>
      ) : null}
      <p class="summary__head">
        {now.workoutCount} {now.workoutCount === 1 ? 'workout' : 'workouts'} ·{' '}
        {durationLabel(now.durationSeconds) || '0 min'}
      </p>
      {now.hardSetsByMuscle.map(([m, n]) => (
        <div class="summary__bar" key={m}>
          <span class="summary__bar-label">{muscleLabel(m)}</span>
          <span class="summary__track" aria-hidden="true">
            <span class="summary__fill" style={{ width: `${Math.round((n / top) * 100)}%` }} />
          </span>
          <span class="summary__bar-n">{n}</span>
        </div>
      ))}
    </section>
  );
}

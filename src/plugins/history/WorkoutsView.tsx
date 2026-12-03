import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { PluginContext, WorkoutSummary } from '../../plugin-api';
import { dayLabel, durationLabel, groupBy, monthKey, monthLabel } from './format';

export function WorkoutsView({
  ctx,
  version,
}: {
  ctx: PluginContext;
  version: number;
}): JSX.Element {
  const [rows, setRows] = useState<WorkoutSummary[] | null>(null);

  useEffect(() => {
    let live = true;
    void ctx.history.listWorkouts({ order: 'newest' }).then((list) => {
      if (live) setRows(list);
    });
    return () => {
      live = false;
    };
  }, [ctx, version]);

  if (rows === null) return <p class="history__note">Loading…</p>;
  if (rows.length === 0) return <p class="history__note">No workouts yet.</p>;

  return (
    <div>
      {groupBy(rows, (row) => monthKey(row.workout.localDate)).map(([key, items]) => (
        <section key={key} class="history__month">
          <h2>{monthLabel(key)}</h2>
          <ul class="history__list">
            {items.map(({ workout, exerciseCount, workingSetCount, durationSeconds }) => (
              <li key={workout.id}>
                <a
                  class="history__row"
                  href={ctx.ui.linkTo({ core: 'workout', workoutId: workout.id })}
                >
                  <span class="history__main">
                    <span class="history__date">{dayLabel(workout.localDate)}</span>
                    <span class="history__name">{workout.name ?? 'Workout'}</span>
                  </span>
                  <span class="history__meta">
                    {[
                      durationLabel(durationSeconds),
                      `${exerciseCount} ${exerciseCount === 1 ? 'exercise' : 'exercises'}`,
                      `${workingSetCount} ${workingSetCount === 1 ? 'set' : 'sets'}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

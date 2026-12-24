import type { JSX } from 'preact';
import type { WorkoutDetail } from '../../plugin-api';
import type { Week } from './dates';
import { shortDate } from './dates';
import { muscleRows, shadeOf, weeklyHardSets } from './hardSets';
import { muscleLabel } from './muscles';

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** Hard sets per muscle for the given weeks (oldest first), as a shaded table. */
export function HardSetsCard({
  details,
  weeks,
}: {
  details: readonly WorkoutDetail[];
  weeks: readonly Week[];
}): JSX.Element {
  const stats = weeklyHardSets(details, weeks);
  const rows = muscleRows(stats);
  const workouts = stats.reduce((a, s) => a + s.workoutCount, 0);
  const noRir = stats.reduce((a, s) => a + s.noRirSets, 0);

  return (
    <section class="data__card" aria-label="Hard sets per week">
      <h2 class="data__title">Hard sets per week</h2>
      {workouts === 0 ? (
        <p class="data__empty">No workouts in the last 4 weeks.</p>
      ) : rows.length === 0 ? (
        <p class="data__empty">No hard sets yet. Hard sets are working sets with RIR 3 or less.</p>
      ) : (
        <div class="data__scroll">
          <table class="data__table">
            <thead>
              <tr>
                <th scope="col" class="data__corner">
                  <span class="data__sr">Muscle</span>
                </th>
                {stats.map((s) => (
                  <th scope="col" key={s.week.from}>
                    Week of {shortDate(s.week.from)}
                    <span class="data__count">{plural(s.workoutCount, 'workout', 'workouts')}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.muscle}>
                  <th scope="row">{muscleLabel(r.muscle)}</th>
                  {r.counts.map((n, i) => (
                    <td
                      key={stats[i]?.week.from}
                      class="data__cell"
                      data-shade={shadeOf(n)}
                      aria-label={`${muscleLabel(r.muscle)}, week of ${shortDate(stats[i]?.week.from ?? '')}: ${plural(n, 'hard set', 'hard sets')}`}
                    >
                      {n > 0 ? n : ''}
                    </td>
                  ))}
                </tr>
              ))}
              <tr class="data__all">
                <th scope="row">All muscles</th>
                {stats.map((s) => (
                  <td
                    key={s.week.from}
                    class="data__cell"
                    aria-label={`All muscles, week of ${shortDate(s.week.from)}: ${plural(s.hardSets, 'hard set', 'hard sets')}`}
                  >
                    {s.hardSets > 0 ? s.hardSets : ''}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p class="data__note">
        Working sets at RIR 3 or less, counted for each exercise’s main muscle. Studies usually
        count 10 to 20 hard sets a week per muscle, including muscles worked indirectly, so these
        numbers run low.
      </p>
      {noRir > 0 && (
        <p class="data__note">
          {noRir === 1
            ? '1 working set has no RIR, so it isn’t counted.'
            : `${noRir} working sets have no RIR, so they aren’t counted.`}
        </p>
      )}
    </section>
  );
}

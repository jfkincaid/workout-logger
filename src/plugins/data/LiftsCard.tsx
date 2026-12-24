import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { WorkoutDetail } from '../../plugin-api';
import { setText } from '../../ui';
import { shortDate } from './dates';
import { bodyWeightLeftOut, liftRows } from './lifts';
import { SparkLine } from './SparkLine';

/** Lifts shown before the "Show all" button. */
const FIRST_SHOWN = 8;

/** Each lift done in at least 2 workouts: how its last two sessions compare, and its recent best sets. */
export function LiftsCard({ details }: { details: readonly WorkoutDetail[] }): JSX.Element {
  const [all, setAll] = useState(false);
  const rows = liftRows(details);
  const shown = all ? rows : rows.slice(0, FIRST_SHOWN);

  return (
    <section class="data__card" aria-label="Lifts">
      <h2 class="data__title">Lifts</h2>
      {rows.length === 0 ? (
        <p class="data__empty">
          No lifts to show yet. A lift appears once you have logged it with RIR in 2 workouts in the
          last 12 weeks.
        </p>
      ) : (
        <ul class="data__lifts">
          {shown.map((r) => (
            <li class="data__lift" key={r.exercise.id}>
              <div class="data__lift-head">
                <span class="data__lift-name">{r.exercise.name}</span>
                <span class="data__lift-note">{r.note}</span>
              </div>
              <ul class="data__sessions">
                {r.sessions.map((s) => (
                  <li class="data__session" key={s.date + s.best.max}>
                    <span class="data__session-date">{shortDate(s.date)}</span>
                    <span class="data__session-set">
                      {setText(s.best.weight, s.best.reps, r.exercise)}
                    </span>
                  </li>
                ))}
              </ul>
              <SparkLine values={r.sessions.map((s) => s.best.max)} />
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > FIRST_SHOWN && (
        <button type="button" class="data__more" onClick={() => setAll(true)}>
          Show all lifts ({rows.length})
        </button>
      )}
      <p class="data__note">
        Best set = highest estimated max, from weight, reps and RIR. Read it as a comparison between
        your own sessions, not a true max.
      </p>
      {bodyWeightLeftOut(details) && (
        <p class="data__note">Body-weight exercises aren’t shown yet.</p>
      )}
    </section>
  );
}

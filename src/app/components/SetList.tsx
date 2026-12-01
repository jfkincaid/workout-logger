import type { JSX } from 'preact';
import type { WorkoutSet } from '../../core/model/types';

export interface SetListProps {
  sets: readonly WorkoutSet[];
}

/** The sets logged so far, in order: `1  W  95 × 10` or `2  185 × 8  RIR 2`. */
export function SetList({ sets }: SetListProps): JSX.Element | null {
  if (sets.length === 0) return null;
  return (
    <ol class="set-list" aria-label="Logged sets">
      {sets.map((s, i) => (
        <li key={s.id} class="set-list__item">
          <span class="set-list__num">{i + 1}</span>
          {s.kind === 'warmup' ? <span class="set-list__kind">W</span> : null}
          <span>
            {s.weight} × {s.reps}
          </span>
          {s.rir !== null ? <span class="set-list__rir">RIR {s.rir}</span> : null}
        </li>
      ))}
    </ol>
  );
}

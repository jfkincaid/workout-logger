import type { JSX } from 'preact';
import type { WorkoutSet } from '../../core/model/types';

export interface SetListProps {
  sets: readonly WorkoutSet[];
  /** Called when a logged set is tapped. */
  onSelect?: (set: WorkoutSet) => void;
}

/** The sets logged so far, in order: `1  W  95 × 10` or `2  185 × 8  RIR 2`. */
export function SetList({ sets, onSelect }: SetListProps): JSX.Element | null {
  if (sets.length === 0) return null;
  return (
    <ol class="set-list" aria-label="Logged sets">
      {sets.map((s, i) => (
        <li key={s.id} class="set-list__item">
          <button
            type="button"
            class="set-list__btn"
            aria-label={`Edit set ${i + 1}`}
            onClick={() => onSelect?.(s)}
          >
            <span class="set-list__num">{i + 1}</span>{' '}
            {s.kind === 'warmup' ? <span class="set-list__kind">W</span> : null}
            {s.kind === 'warmup' ? ' ' : null}
            <span class="set-list__load">
              {s.weight} × {s.reps}
            </span>
            {s.rir !== null ? ' ' : null}
            {s.rir !== null ? <span class="set-list__rir">RIR {s.rir}</span> : null}
          </button>
        </li>
      ))}
    </ol>
  );
}

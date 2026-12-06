import type { JSX } from 'preact';
import type { Totals } from './summary';
import { muscleLabel, volumeLabel } from './summary';

export function Tiles({ now, last }: { now: Totals; last?: Totals }): JSX.Element {
  return (
    <div class="summary__tiles">
      <div class="summary__tile">
        <span class="summary__label">Hard sets</span>
        <span class="summary__value">{now.hasRir ? now.hardSets : '–'}</span>
        {!now.hasRir ? <span class="summary__sub">no RIR logged</span> : null}
        {last ? (
          <span class="summary__sub">last week {last.hasRir ? last.hardSets : '–'}</span>
        ) : null}
      </div>
      <div class="summary__tile">
        <span class="summary__label">Total volume</span>
        <span class="summary__value">{volumeLabel(now.volumeLb)}</span>
        {last ? <span class="summary__sub">last week {volumeLabel(last.volumeLb)}</span> : null}
      </div>
    </div>
  );
}

export function MuscleLine({ totals }: { totals: Totals }): JSX.Element | null {
  if (totals.hardSetsByMuscle.length === 0) return null;
  return (
    <p class="summary__muscles">
      {totals.hardSetsByMuscle.map(([m, n]) => `${muscleLabel(m)} ${n}`).join(' · ')}
    </p>
  );
}

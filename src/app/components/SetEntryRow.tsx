import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { SetInput } from '../../core/services/workoutService';
import { Button, Chip, NumberField, repsLabel, weightLabel, type LoadingLike } from '../../ui';

export interface SetPrefill {
  weight: number | null;
  reps: number | null;
  rir: number | null;
  /** Start with the Warm-up chip on. */
  warmup: boolean;
}

export interface SetEntryRowProps {
  weightStep: number;
  /** The exercise's `weightMeans` and `sides`, which only change the label words. */
  loading?: LoadingLike;
  /** Starting numbers, see `nextPrefill`. */
  prefill: SetPrefill;
  onLog: (input: SetInput) => void;
  /** True while a set is being saved; the Log set button is disabled. */
  saving?: boolean;
}

const RIR_CHOICES = [0, 1, 2, 3, 4, 5] as const;

/** Weight and reps steppers, RIR chips, a warm-up chip and the Log set button. */
export function SetEntryRow({
  weightStep,
  loading = {},
  prefill,
  onLog,
  saving = false,
}: SetEntryRowProps): JSX.Element {
  const [weight, setWeight] = useState<number | null>(prefill.weight);
  const [reps, setReps] = useState<number | null>(prefill.reps);
  const [rir, setRir] = useState<number | null>(prefill.rir);
  const [warmup, setWarmup] = useState(prefill.warmup);

  const toggleWarmup = (): void => {
    const next = !warmup;
    setWarmup(next);
    if (next) setRir(null);
  };

  const canLog = weight !== null && reps !== null;
  const log = (): void => {
    if (weight === null || reps === null) return;
    onLog({ weight, reps, rir: warmup ? null : rir, kind: warmup ? 'warmup' : 'working' });
  };

  return (
    <div class="set-entry">
      <div class="set-entry__fields">
        <div class="set-entry__field">
          <span class="set-entry__label" aria-hidden="true">
            {weightLabel(loading)}
          </span>
          <NumberField
            label="Weight"
            value={weight}
            onChange={setWeight}
            step={weightStep}
            inputMode="decimal"
          />
        </div>
        <div class="set-entry__field">
          <span class="set-entry__label" aria-hidden="true">
            {repsLabel(loading)}
          </span>
          <NumberField label="Reps" value={reps} onChange={setReps} inputMode="numeric" />
        </div>
      </div>
      <div class="set-entry__field">
        <span class="set-entry__label" aria-hidden="true">
          RIR
        </span>
        <div class="set-entry__chips" role="group" aria-label="Reps in reserve">
          {RIR_CHOICES.map((n) => (
            <Chip key={n} label={String(n)} selected={rir === n} onClick={() => setRir(n)} />
          ))}
          <Chip label="–" selected={rir === null} onClick={() => setRir(null)} />
        </div>
      </div>
      <div class="set-entry__actions">
        <Chip label="Warm-up" selected={warmup} onClick={toggleWarmup} />
        <Button variant="primary" onClick={log} disabled={!canLog || saving}>
          Log set
        </Button>
      </div>
    </div>
  );
}

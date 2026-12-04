import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { WorkoutSet } from '../../core/model/types';
import type { SetEdit } from '../../core/services/workoutService';
import {
  Button,
  Chip,
  confirm,
  NumberField,
  repsLabel,
  Sheet,
  Stack,
  weightLabel,
  type LoadingLike,
} from '../../ui';

export interface SetEditSheetProps {
  /** The set being edited; `null` keeps the sheet closed. */
  set: WorkoutSet | null;
  weightStep: number;
  /** The exercise's `weightMeans` and `sides`, which only change the label words. */
  loading?: LoadingLike;
  onSave: (changes: SetEdit) => void;
  onDelete: () => void;
  onClose: () => void;
}

const RIR_CHOICES = [0, 1, 2, 3, 4, 5] as const;

/** Edit a logged set's weight, reps, RIR and kind, or delete it. */
export function SetEditSheet({
  set,
  weightStep,
  loading,
  onSave,
  onDelete,
  onClose,
}: SetEditSheetProps): JSX.Element | null {
  if (!set) return null;
  // Keyed by set id so each set opens with its own numbers.
  return (
    <SetEditForm
      key={set.id}
      set={set}
      weightStep={weightStep}
      loading={loading}
      onSave={onSave}
      onDelete={onDelete}
      onClose={onClose}
    />
  );
}

interface FormProps extends Omit<SetEditSheetProps, 'set'> {
  set: WorkoutSet;
}

function SetEditForm({
  set,
  weightStep,
  loading = {},
  onSave,
  onDelete,
  onClose,
}: FormProps): JSX.Element {
  const [weight, setWeight] = useState<number | null>(set.weight);
  const [reps, setReps] = useState<number | null>(set.reps);
  const [rir, setRir] = useState<number | null>(set.rir);
  const [warmup, setWarmup] = useState(set.kind === 'warmup');

  const toggleWarmup = (): void => {
    const next = !warmup;
    setWarmup(next);
    if (next) setRir(null);
  };

  const save = (): void => {
    if (weight === null || reps === null) return;
    onSave({ weight, reps, rir: warmup ? null : rir, kind: warmup ? 'warmup' : 'working' });
  };

  const remove = (): void => {
    void confirm({
      title: 'Delete this set?',
      message: 'The set is removed and the sets after it are renumbered.',
      confirmLabel: 'Delete',
      destructive: true,
    }).then((yes) => {
      if (yes) onDelete();
    });
  };

  return (
    <Sheet open title="Edit set" onClose={onClose}>
      <Stack>
        <div class="set-entry set-entry--sheet">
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
          </div>
        </div>
        <Stack row>
          <Button variant="danger" onClick={remove}>
            Delete
          </Button>
          <Button variant="primary" onClick={save} disabled={weight === null || reps === null}>
            Save
          </Button>
        </Stack>
      </Stack>
    </Sheet>
  );
}

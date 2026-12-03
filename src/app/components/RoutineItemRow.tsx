import type { JSX } from 'preact';
import type { RoutineItem } from '../../core/model/types';
import type { RoutineItemTargets } from '../../core/services/routineService';
import { Button, IconButton } from '../../ui';
import { RestTimePicker } from './RestTimePicker';

export interface RoutineItemRowProps {
  item: RoutineItem;
  exerciseName: string;
  isFirst: boolean;
  isLast: boolean;
  onTargets: (targets: RoutineItemTargets) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

const toNumber = (text: string): number | null => {
  const clean = text.trim();
  if (clean === '') return null;
  const n = Number(clean);
  return Number.isNaN(n) ? null : n;
};

/** One exercise in a routine: its name, targets (sets, reps, rest) and move/remove buttons. */
export function RoutineItemRow({
  item,
  exerciseName,
  isFirst,
  isLast,
  onTargets,
  onMoveUp,
  onMoveDown,
  onRemove,
}: RoutineItemRowProps): JSX.Element {
  const field = (
    label: string,
    value: number | undefined,
    key: keyof RoutineItemTargets,
  ): JSX.Element => (
    <label class="routine-item__field">
      <span class="routine-item__label">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`${label} for ${exerciseName}`}
        defaultValue={value === undefined ? '' : String(value)}
        key={`${key}-${value ?? ''}`}
        onChange={(e) => onTargets({ [key]: toNumber(e.currentTarget.value) })}
      />
    </label>
  );
  return (
    <li class="routine-item">
      <strong class="routine-item__name">{exerciseName}</strong>
      <div class="routine-item__fields">
        {field('Sets', item.targetSets, 'targetSets')}
        {field('Reps', item.targetReps, 'targetReps')}
        <label class="routine-item__field">
          <span class="routine-item__label">Rest</span>
          <RestTimePicker
            value={item.restSeconds}
            label={`Rest for ${exerciseName}`}
            onChange={(seconds) => onTargets({ restSeconds: seconds ?? null })}
          />
        </label>
      </div>
      <div class="routine-item__actions">
        <IconButton icon="up" label="Move up" disabled={isFirst} onClick={onMoveUp} />
        <IconButton icon="down" label="Move down" disabled={isLast} onClick={onMoveDown} />
        <Button variant="danger" onClick={onRemove}>
          Remove
        </Button>
      </div>
    </li>
  );
}

import type { JSX } from 'preact';
import type { RoutineItem } from '../../core/model/types';
import type { RoutineItemTargets } from '../../core/services/routineService';
import { Button, Stack } from '../../ui';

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
    <label>
      {label}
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
    <li>
      <Stack>
        <strong>{exerciseName}</strong>
        <Stack row>
          {field('Sets', item.targetSets, 'targetSets')}
          {field('Reps', item.targetReps, 'targetReps')}
          {field('Rest (sec)', item.restSeconds, 'restSeconds')}
        </Stack>
        <Stack row>
          <Button disabled={isFirst} onClick={onMoveUp}>
            Move up
          </Button>
          <Button disabled={isLast} onClick={onMoveDown}>
            Move down
          </Button>
          <Button variant="danger" onClick={onRemove}>
            Remove
          </Button>
        </Stack>
      </Stack>
    </li>
  );
}

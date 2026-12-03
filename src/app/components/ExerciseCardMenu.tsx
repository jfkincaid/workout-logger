import type { JSX } from 'preact';
import { Button, Sheet, Stack } from '../../ui';
import { RestTimePicker } from './RestTimePicker';

export interface ExerciseCardMenuProps {
  open: boolean;
  exerciseName: string;
  hasSets: boolean;
  /** This exercise's own rest override, in seconds; `undefined` means Default. */
  restSeconds: number | undefined;
  onClose: () => void;
  onSwap: () => void;
  onAddAfter: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRestChange: (seconds: number | undefined) => void;
  onRemove: () => void;
}

/** The ⋯ menu on an exercise card. */
export function ExerciseCardMenu({
  open,
  exerciseName,
  hasSets,
  restSeconds,
  onClose,
  onSwap,
  onAddAfter,
  onMoveUp,
  onMoveDown,
  onRestChange,
  onRemove,
}: ExerciseCardMenuProps): JSX.Element | null {
  return (
    <Sheet open={open} title={exerciseName} onClose={onClose}>
      <Stack>
        {hasSets ? (
          <>
            <p>This exercise has sets, so it can't be swapped.</p>
            <Button onClick={onAddAfter}>Add another exercise after this one</Button>
          </>
        ) : (
          <Button onClick={onSwap}>Swap exercise</Button>
        )}
        <Button onClick={onMoveUp}>Move up</Button>
        <Button onClick={onMoveDown}>Move down</Button>
        <label class="rest-menu">
          <span class="rest-menu__label">Set rest time</span>
          <RestTimePicker
            value={restSeconds}
            label={`Rest time for ${exerciseName}`}
            onChange={onRestChange}
          />
        </label>
        <Button variant="danger" onClick={onRemove}>
          Remove
        </Button>
      </Stack>
    </Sheet>
  );
}

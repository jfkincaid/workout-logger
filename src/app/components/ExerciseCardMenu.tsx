import type { JSX } from 'preact';
import { Button, Sheet, Stack } from '../../ui';

export interface ExerciseCardMenuProps {
  open: boolean;
  exerciseName: string;
  hasSets: boolean;
  onClose: () => void;
  onSwap: () => void;
  onAddAfter: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

/** The ⋯ menu on an exercise card. */
export function ExerciseCardMenu({
  open,
  exerciseName,
  hasSets,
  onClose,
  onSwap,
  onAddAfter,
  onMoveUp,
  onMoveDown,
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
        <Button variant="danger" onClick={onRemove}>
          Remove
        </Button>
      </Stack>
    </Sheet>
  );
}

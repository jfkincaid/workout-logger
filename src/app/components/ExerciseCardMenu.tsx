import type { JSX } from 'preact';
import { Button, Sheet, Stack } from '../../ui';
import { RestTimePicker } from './RestTimePicker';

export interface ExerciseCardMenuProps {
  open: boolean;
  exerciseName: string;
  /** Sets or cardio time are logged, so the exercise can't be swapped. */
  hasSets: boolean;
  /** A cardio exercise has no rest time. */
  cardio?: boolean;
  /** This exercise's own rest override, in seconds; `undefined` means Default. */
  restSeconds: number | undefined;
  /** Whether the card can move up or down among the open cards (default: yes). */
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onClose: () => void;
  onSwap: () => void;
  onAddAfter: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRestChange: (seconds: number | undefined) => void;
  /** Whether the exercise already has a note (the button then reads Edit note). */
  hasNote: boolean;
  onNote: () => void;
  onRemove: () => void;
}

/** The ⋯ menu on an exercise card. */
export function ExerciseCardMenu({
  open,
  exerciseName,
  hasSets,
  cardio = false,
  restSeconds,
  canMoveUp = true,
  canMoveDown = true,
  onClose,
  onSwap,
  onAddAfter,
  onMoveUp,
  onMoveDown,
  onRestChange,
  hasNote,
  onNote,
  onRemove,
}: ExerciseCardMenuProps): JSX.Element | null {
  return (
    <Sheet open={open} title={exerciseName} onClose={onClose}>
      <Stack>
        {hasSets ? (
          <>
            <p>This exercise has {cardio ? 'logged time' : 'sets'}, so it can't be swapped.</p>
            <Button onClick={onAddAfter}>Add another exercise after this one</Button>
          </>
        ) : (
          <Button onClick={onSwap}>Swap exercise</Button>
        )}
        <Button onClick={onMoveUp} disabled={!canMoveUp}>
          Move up
        </Button>
        <Button onClick={onMoveDown} disabled={!canMoveDown}>
          Move down
        </Button>
        {cardio ? null : (
          <label class="rest-menu">
            <span class="rest-menu__label">Set rest time</span>
            <RestTimePicker
              value={restSeconds}
              label={`Rest time for ${exerciseName}`}
              onChange={onRestChange}
            />
          </label>
        )}
        <Button onClick={onNote}>{hasNote ? 'Edit note' : 'Add note'}</Button>
        <Button variant="danger" onClick={onRemove}>
          Remove
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </Stack>
    </Sheet>
  );
}

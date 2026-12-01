import type { JSX } from 'preact';
import { Button, Sheet, Stack } from '../../ui';

export interface StaleWorkoutDialogProps {
  open: boolean;
  onFinish: () => void;
  onKeepGoing: () => void;
  onDiscard: () => void;
}

/** Asked on boot when the workout in progress started more than 12 hours ago. */
export function StaleWorkoutDialog({
  open,
  onFinish,
  onKeepGoing,
  onDiscard,
}: StaleWorkoutDialogProps): JSX.Element | null {
  return (
    <Sheet open={open} title="Finish this workout or keep going?" onClose={onKeepGoing}>
      <Stack>
        <p>This workout started more than 12 hours ago.</p>
        <Button variant="primary" onClick={onFinish}>
          Finish
        </Button>
        <Button onClick={onKeepGoing}>Keep going</Button>
        <Button variant="danger" onClick={onDiscard}>
          Discard
        </Button>
      </Stack>
    </Sheet>
  );
}

import type { JSX } from 'preact';
import type { RoutineDiff } from '../../core/services/routineService';
import { Button, Sheet, Stack } from '../../ui';

export interface SaveRoutineChangesDialogProps {
  open: boolean;
  routineName: string;
  diff: RoutineDiff;
  onSave: () => void;
  onKeep: () => void;
}

/** Plain-words lines describing what the workout changed in the routine. */
export function describeRoutineDiff(diff: RoutineDiff): string[] {
  const lines: string[] = [];
  for (const e of diff.added) lines.push(`Added ${e.name}`);
  for (const e of diff.removed) lines.push(`Removed ${e.name}`);
  for (const s of diff.swapped) lines.push(`Swapped ${s.from.name} for ${s.to.name}`);
  if (diff.reordered) lines.push('Changed the order of the exercises');
  return lines;
}

/** Asked after finishing a workout that started from a routine and changed its exercise list. */
export function SaveRoutineChangesDialog({
  open,
  routineName,
  diff,
  onSave,
  onKeep,
}: SaveRoutineChangesDialogProps): JSX.Element | null {
  return (
    <Sheet open={open} title="Save changes to this routine?" onClose={onKeep}>
      <Stack>
        <p>This workout changed {routineName}:</p>
        <ul aria-label="Changes">
          {describeRoutineDiff(diff).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <Button variant="primary" onClick={onSave}>
          Save to routine
        </Button>
        <Button onClick={onKeep}>Keep routine as is</Button>
      </Stack>
    </Sheet>
  );
}

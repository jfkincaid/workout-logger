import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { NOTES_MAX_LENGTH } from '../../core/model/validation';
import { Button, Sheet, Stack } from '../../ui';

export interface ExerciseNoteSheetProps {
  open: boolean;
  exerciseName: string;
  /** The current note; `''` for none. */
  note: string;
  onSave: (text: string) => void;
  onClose: () => void;
}

/** A small sheet with one text box for an exercise's note. */
export function ExerciseNoteSheet({
  open,
  exerciseName,
  note,
  onSave,
  onClose,
}: ExerciseNoteSheetProps): JSX.Element | null {
  const [text, setText] = useState(note);
  // Start from the saved note each time the sheet opens.
  useEffect(() => {
    if (open) setText(note);
  }, [open, note]);

  return (
    <Sheet open={open} title={`Note for ${exerciseName}`} onClose={onClose}>
      <Stack>
        <textarea
          aria-label="Note"
          rows={3}
          maxLength={NOTES_MAX_LENGTH}
          autocapitalize="sentences"
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
        />
        <Button variant="primary" onClick={() => onSave(text)}>
          Save
        </Button>
        <Button onClick={onClose}>Cancel</Button>
      </Stack>
    </Sheet>
  );
}

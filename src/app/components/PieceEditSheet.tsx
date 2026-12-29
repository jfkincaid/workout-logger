import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { CardioPiece, CardioSetting } from '../../core/model/types';
import {
  isValidDistance,
  isValidEffort,
  isValidIncline,
  isValidLevel,
  isValidPieceSeconds,
  isValidSpeed,
} from '../../core/model/validation';
import type { PieceEdit } from '../../core/services/workoutService';
import { Button, confirm, effortText, NumberField, Sheet, Stack } from '../../ui';

export interface PieceEditSheetProps {
  /** The piece being edited; `null` keeps the sheet closed. */
  piece: CardioPiece | null;
  /** The exercise's machine settings; a box for each, in this order. */
  settings: readonly CardioSetting[];
  /** A boxing round: no Miles box. */
  rounds?: boolean;
  /** Shows Effort (0–10); a piece that already has one shows it anyway, so it can be cleared. */
  showEffort?: boolean;
  /** Called with only the fields that changed (none if nothing did). */
  onSave: (changes: PieceEdit) => void;
  onDelete: () => void;
  onClose: () => void;
}

const SETTING_FIELDS: Record<
  CardioSetting,
  { name: string; label: string; valid: (n: number) => boolean }
> = {
  speed: { name: 'Speed', label: 'Speed (mph)', valid: isValidSpeed },
  incline: { name: 'Incline', label: 'Incline (%)', valid: isValidIncline },
  level: { name: 'Level', label: 'Level', valid: isValidLevel },
};

const ALL_SETTINGS: readonly CardioSetting[] = ['speed', 'incline', 'level'];

/** Edit a logged piece's time, distance, settings and effort, or delete it. */
export function PieceEditSheet({ piece, ...rest }: PieceEditSheetProps): JSX.Element | null {
  if (!piece) return null;
  // Keyed by piece id so each piece opens with its own numbers.
  return <PieceEditForm key={piece.id} piece={piece} {...rest} />;
}

interface FormProps extends Omit<PieceEditSheetProps, 'piece'> {
  piece: CardioPiece;
}

interface FieldProps {
  name: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  inputMode?: 'decimal' | 'numeric';
}

function Field({ name, label, value, onChange, inputMode }: FieldProps): JSX.Element {
  return (
    <div class="set-entry__field">
      <span class="set-entry__label" aria-hidden="true">
        {label}
      </span>
      <NumberField
        label={name}
        value={value}
        onChange={onChange}
        inputMode={inputMode ?? 'decimal'}
      />
    </div>
  );
}

const isWholeFrom0To = (n: number, max: number): boolean =>
  Number.isInteger(n) && n >= 0 && n <= max;

function PieceEditForm({
  piece,
  settings,
  rounds = false,
  showEffort = true,
  onSave,
  onDelete,
  onClose,
}: FormProps): JSX.Element {
  const effortShown = !rounds || showEffort || piece.effort !== null;
  const [min, setMin] = useState<number | null>(
    piece.seconds >= 60 ? Math.floor(piece.seconds / 60) : null,
  );
  const [sec, setSec] = useState<number | null>(piece.seconds % 60 > 0 ? piece.seconds % 60 : null);
  const [distance, setDistance] = useState(piece.distance);
  const [values, setValues] = useState<Record<CardioSetting, number | null>>({
    speed: piece.speed,
    incline: piece.incline,
    level: piece.level,
  });
  const [effort, setEffort] = useState(piece.effort);

  // The exercise's settings, plus any it no longer lists that this piece has a value for.
  const shown = [
    ...settings,
    ...ALL_SETTINGS.filter((s) => !settings.includes(s) && piece[s] !== null),
  ];

  const seconds = (min ?? 0) * 60 + (sec ?? 0);
  const valid =
    isValidPieceSeconds(seconds) &&
    (min === null || isWholeFrom0To(min, Number.MAX_SAFE_INTEGER)) &&
    (sec === null || isWholeFrom0To(sec, 59)) &&
    (distance === null || isValidDistance(distance)) &&
    shown.every((s) => {
      const value = values[s];
      return value === null || SETTING_FIELDS[s].valid(value);
    }) &&
    (effort === null || isValidEffort(effort));

  const save = (): void => {
    const changes: PieceEdit = {};
    if (seconds !== piece.seconds) changes.seconds = seconds;
    if (distance !== piece.distance) changes.distance = distance;
    for (const s of shown) if (values[s] !== piece[s]) changes[s] = values[s];
    if (effort !== piece.effort) changes.effort = effort;
    onSave(changes);
  };

  const remove = (): void => {
    void confirm({
      title: 'Delete this interval?',
      message: 'The interval is removed and the ones after it are renumbered.',
      confirmLabel: 'Delete',
      destructive: true,
    }).then((yes) => {
      if (yes) onDelete();
    });
  };

  return (
    <Sheet open title="Edit interval" onClose={onClose}>
      <Stack>
        <div class="set-entry set-entry--sheet piece-entry">
          <div class="piece-entry__fields">
            <Field name="Min" label="Min" value={min} onChange={setMin} inputMode="numeric" />
            <Field name="Sec" label="Sec" value={sec} onChange={setSec} inputMode="numeric" />
            {rounds ? null : (
              <Field name="Miles" label="Miles" value={distance} onChange={setDistance} />
            )}
          </div>
          <div class="piece-entry__fields">
            {shown.map((s) => (
              <Field
                key={s}
                name={SETTING_FIELDS[s].name}
                label={SETTING_FIELDS[s].label}
                value={values[s]}
                // Handing back the same object for the same number keeps a half-typed `5.` on screen.
                onChange={(value) => setValues((v) => (v[s] === value ? v : { ...v, [s]: value }))}
              />
            ))}
            {effortShown ? (
              <Field
                name="Effort"
                label="Effort (0–10)"
                value={effort}
                onChange={setEffort}
                inputMode="numeric"
              />
            ) : null}
          </div>
          {effort !== null && isValidEffort(effort) ? (
            <p class="piece-entry__effort">{effortText(effort)}</p>
          ) : null}
        </div>
        <Stack row>
          <Button variant="danger" onClick={remove}>
            Delete
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={!valid}>
            Save
          </Button>
        </Stack>
      </Stack>
    </Sheet>
  );
}

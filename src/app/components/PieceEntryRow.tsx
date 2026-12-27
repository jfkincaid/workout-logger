import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { CardioSetting } from '../../core/model/types';
import {
  isValidDistance,
  isValidEffort,
  isValidIncline,
  isValidLevel,
  isValidPieceSeconds,
  isValidSpeed,
} from '../../core/model/validation';
import type { PieceInput } from '../../core/services/workoutService';
import { Button, effortText, NumberField } from '../../ui';
import type { PiecePrefill } from './prefill';

export interface PieceEntryRowProps {
  /** The exercise's machine settings; a box for each, in this order. */
  settings: readonly CardioSetting[];
  /** Starting numbers, see `cardioPrefill`. */
  prefill: PiecePrefill;
  onLog: (input: PieceInput) => void;
  /** True while a piece is being saved; the Log button is disabled. */
  saving?: boolean;
}

const SETTING_FIELDS: Record<
  CardioSetting,
  { name: string; label: string; valid: (n: number) => boolean }
> = {
  speed: { name: 'Speed', label: 'Speed (mph)', valid: isValidSpeed },
  incline: { name: 'Incline', label: 'Incline (%)', valid: isValidIncline },
  level: { name: 'Level', label: 'Level', valid: isValidLevel },
};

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

/** Time, miles, the machine's settings and effort, then the Log button. */
export function PieceEntryRow({
  settings,
  prefill,
  onLog,
  saving = false,
}: PieceEntryRowProps): JSX.Element {
  const start = prefill.seconds;
  const [min, setMin] = useState<number | null>(
    start !== null && start >= 60 ? Math.floor(start / 60) : null,
  );
  const [sec, setSec] = useState<number | null>(
    start !== null && start % 60 > 0 ? start % 60 : null,
  );
  const [distance, setDistance] = useState(prefill.distance);
  const [values, setValues] = useState<Record<CardioSetting, number | null>>({
    speed: prefill.speed,
    incline: prefill.incline,
    level: prefill.level,
  });
  const [effort, setEffort] = useState(prefill.effort);

  const seconds = (min ?? 0) * 60 + (sec ?? 0);
  const valid =
    isValidPieceSeconds(seconds) &&
    (min === null || isWholeFrom0To(min, Number.MAX_SAFE_INTEGER)) &&
    (sec === null || isWholeFrom0To(sec, 59)) &&
    (distance === null || isValidDistance(distance)) &&
    settings.every((s) => {
      const value = values[s];
      return value === null || SETTING_FIELDS[s].valid(value);
    }) &&
    (effort === null || isValidEffort(effort));

  const log = (): void => {
    // A setting the exercise doesn't list has no box, so nothing is saved for it.
    const setting = (s: CardioSetting): number | null => (settings.includes(s) ? values[s] : null);
    onLog({
      seconds,
      distance,
      speed: setting('speed'),
      incline: setting('incline'),
      level: setting('level'),
      effort,
    });
  };

  return (
    <div class="set-entry piece-entry">
      <div class="piece-entry__fields">
        <Field name="Min" label="Min" value={min} onChange={setMin} inputMode="numeric" />
        <Field name="Sec" label="Sec" value={sec} onChange={setSec} inputMode="numeric" />
        <Field name="Miles" label="Miles" value={distance} onChange={setDistance} />
      </div>
      <div class="piece-entry__fields">
        {settings.map((s) => (
          <Field
            key={s}
            name={SETTING_FIELDS[s].name}
            label={SETTING_FIELDS[s].label}
            value={values[s]}
            // Handing back the same object for the same number keeps a half-typed `5.` on screen.
            onChange={(value) => setValues((v) => (v[s] === value ? v : { ...v, [s]: value }))}
          />
        ))}
        <Field
          name="Effort"
          label="Effort (0–10)"
          value={effort}
          onChange={setEffort}
          inputMode="numeric"
        />
      </div>
      {effort !== null && isValidEffort(effort) ? (
        <p class="piece-entry__effort">{effortText(effort)}</p>
      ) : null}
      <div class="set-entry__actions">
        <Button variant="primary" onClick={log} disabled={!valid || saving}>
          Log
        </Button>
      </div>
    </div>
  );
}

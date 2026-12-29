import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { CardioSetting, IsoDateTime } from '../../core/model/types';
import {
  isValidDistance,
  isValidEffort,
  isValidIncline,
  isValidLevel,
  isValidPieceSeconds,
  isValidSpeed,
} from '../../core/model/validation';
import type { PieceInput, TimedPieceInput } from '../../core/services/workoutService';
import { Button, effortText, NumberField } from '../../ui';
import { CardioTimer } from './CardioTimer';
import type { PiecePrefill } from './prefill';

export interface PieceEntryRowProps {
  /** The exercise's machine settings; a box for each, in this order. */
  settings: readonly CardioSetting[];
  /** Starting numbers, see `cardioPrefill`. */
  prefill: PiecePrefill;
  /** `count` is how many copies to log; always 1 unless `rounds`. */
  onLog: (input: PieceInput, count: number) => void;
  /** A boxing card: a Rounds box, and no Miles. */
  rounds?: boolean;
  /** Shows Effort (0–10); when hidden no effort is saved. */
  showEffort?: boolean;
  /** True while a piece is being saved; the buttons are disabled. */
  saving?: boolean;
  /** Set while this exercise's timer runs: a clock replaces Min, Sec and Log. */
  timerStartedAt?: IsoDateTime | undefined;
  onStart: () => void;
  /** With `next`, the next piece's timer starts at once. */
  onStop: (extras: TimedPieceInput, next: boolean) => void;
  onCancel: () => void;
  /** True when Start can't be used (the workout is paused, or another timer runs). */
  startDisabled?: boolean;
  /** Says why, when another exercise's timer is the reason. */
  startNote?: string | undefined;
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
  zeroText?: string | undefined;
}

function Field({ name, label, value, onChange, inputMode, zeroText }: FieldProps): JSX.Element {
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
        {...(zeroText === undefined ? {} : { zeroText })}
      />
    </div>
  );
}

const isWholeFrom0To = (n: number, max: number): boolean =>
  Number.isInteger(n) && n >= 0 && n <= max;

/** Time (typed or timed), miles or rounds, the machine's settings and effort. */
export function PieceEntryRow({
  settings,
  prefill,
  onLog,
  saving = false,
  timerStartedAt,
  onStart,
  onStop,
  onCancel,
  startDisabled = false,
  startNote,
  rounds = false,
  showEffort = true,
}: PieceEntryRowProps): JSX.Element {
  const start = prefill.seconds;
  const [min, setMin] = useState<number | null>(
    start !== null && start >= 60 ? Math.floor(start / 60) : null,
  );
  const [sec, setSec] = useState<number | null>(
    // A rounds card shows a whole minute as `00` seconds, not an empty box.
    start !== null && (start % 60 > 0 || rounds) ? start % 60 : null,
  );
  const [count, setCount] = useState<number | null>(1);
  const [distance, setDistance] = useState(prefill.distance);
  const [values, setValues] = useState<Record<CardioSetting, number | null>>({
    speed: prefill.speed,
    incline: prefill.incline,
    level: prefill.level,
  });
  const [effort, setEffort] = useState(prefill.effort);

  const seconds = (min ?? 0) * 60 + (sec ?? 0);
  const miles = rounds ? null : distance;
  const rating = showEffort ? effort : null;
  // Everything but the time, which the timer works out for itself.
  const extrasValid =
    (miles === null || isValidDistance(miles)) &&
    settings.every((s) => {
      const value = values[s];
      return value === null || SETTING_FIELDS[s].valid(value);
    }) &&
    (rating === null || isValidEffort(rating));
  const countValid =
    !rounds || (count !== null && Number.isInteger(count) && count >= 1 && count <= 30);
  const valid =
    extrasValid &&
    countValid &&
    isValidPieceSeconds(seconds) &&
    (min === null || isWholeFrom0To(min, Number.MAX_SAFE_INTEGER)) &&
    (sec === null || isWholeFrom0To(sec, 59));

  const extras = (): TimedPieceInput => {
    // A setting the exercise doesn't list has no box, so nothing is saved for it.
    const setting = (s: CardioSetting): number | null => (settings.includes(s) ? values[s] : null);
    return {
      distance: miles,
      speed: setting('speed'),
      incline: setting('incline'),
      level: setting('level'),
      effort: rating,
    };
  };
  const running = timerStartedAt !== undefined;

  return (
    <div class="set-entry piece-entry">
      {running ? (
        <CardioTimer
          startedAt={timerStartedAt}
          onStop={() => onStop(extras(), false)}
          onNext={() => onStop(extras(), true)}
          onCancel={onCancel}
          showNext={!rounds}
          invalid={!extrasValid}
          saving={saving}
        />
      ) : null}
      <div class="piece-entry__fields">
        {running || !rounds ? null : (
          <Field
            name="Rounds"
            label="Rounds"
            value={count}
            onChange={setCount}
            inputMode="numeric"
          />
        )}
        {running ? null : (
          <Field name="Min" label="Min" value={min} onChange={setMin} inputMode="numeric" />
        )}
        {running ? null : (
          <Field
            name="Sec"
            label="Sec"
            value={sec}
            onChange={setSec}
            inputMode="numeric"
            zeroText={rounds ? '00' : undefined}
          />
        )}
        {rounds ? null : (
          <Field name="Miles" label="Miles" value={distance} onChange={setDistance} />
        )}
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
        {showEffort ? (
          <Field
            name="Effort"
            label="Effort (0–10)"
            value={effort}
            onChange={setEffort}
            inputMode="numeric"
          />
        ) : null}
      </div>
      {rating !== null && isValidEffort(rating) ? (
        <p class="piece-entry__effort">{effortText(rating)}</p>
      ) : null}
      {running ? null : (
        <>
          <div class="set-entry__actions">
            {rounds ? null : (
              <Button onClick={onStart} disabled={startDisabled || saving}>
                Start
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => onLog({ seconds, ...extras() }, rounds ? (count ?? 1) : 1)}
              disabled={!valid || saving}
            >
              Log
            </Button>
          </div>
          {rounds ? (
            <button
              type="button"
              class="piece-entry__time"
              onClick={onStart}
              disabled={startDisabled || saving}
            >
              Time a round
            </button>
          ) : null}
          {startNote ? <p class="piece-entry__effort">{startNote}</p> : null}
        </>
      )}
    </div>
  );
}

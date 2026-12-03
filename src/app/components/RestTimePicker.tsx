import type { JSX } from 'preact';

export interface RestTimePickerProps {
  /** Seconds, or `undefined` for "Default". */
  value: number | undefined;
  /** Accessible name, for example `Rest for Bench Press`. */
  label: string;
  onChange: (seconds: number | undefined) => void;
  class?: string;
}

const STEP_SECONDS = 30;
const MAX_SECONDS = 300;

/** The rest choices: 0:30 steps from 0:30 to 5:00. */
export const REST_CHOICES: readonly number[] = Array.from(
  { length: MAX_SECONDS / STEP_SECONDS },
  (_, i) => (i + 1) * STEP_SECONDS,
);

/** `90` becomes `1:30`; `undefined` becomes `Default`. */
export function formatRest(seconds: number | undefined): string {
  if (seconds === undefined) return 'Default';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** A small picker: Default, then 0:30 to 5:00. A saved value off the list (such as 0:45) stays shown. */
export function RestTimePicker({
  value,
  label,
  onChange,
  class: className,
}: RestTimePickerProps): JSX.Element {
  const choices =
    value !== undefined && !REST_CHOICES.includes(value)
      ? [...REST_CHOICES, value].sort((a, b) => a - b)
      : REST_CHOICES;
  return (
    <select
      class={`rest-picker${className ? ` ${className}` : ''}`}
      aria-label={label}
      value={value === undefined ? '' : String(value)}
      onChange={(e) => {
        const text = e.currentTarget.value;
        onChange(text === '' ? undefined : Number(text));
      }}
    >
      <option value="">Default</option>
      {choices.map((s) => (
        <option key={s} value={String(s)}>
          {formatRest(s)}
        </option>
      ))}
    </select>
  );
}

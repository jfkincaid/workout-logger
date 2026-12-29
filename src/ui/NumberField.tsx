import type { JSX } from 'preact';
import { IconButton } from './IconButton';

export interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number;
  min?: number;
  /** "decimal" for weight, "numeric" for reps. */
  inputMode?: 'decimal' | 'numeric';
  /** How a zero reads, such as "00" for seconds. */
  zeroText?: string;
}

export function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  inputMode = 'decimal',
  zeroText = '0',
}: NumberFieldProps): JSX.Element {
  const bump = (delta: number): void => {
    // Round to avoid 0.1 + 0.2 style noise.
    const next = Math.round(((value ?? 0) + delta) * 1000) / 1000;
    onChange(Math.max(min, next));
  };
  const onInput = (input: HTMLInputElement): void => {
    const text = input.value.trim().replace(',', '.');
    const n = Number(text);
    onChange(text === '' || Number.isNaN(n) ? null : n);
  };
  return (
    <div class="number-field">
      <IconButton icon="minus" label={`Decrease ${label}`} onClick={() => bump(-step)} />
      <input
        type="text"
        inputMode={inputMode}
        aria-label={label}
        value={value === null ? '' : value === 0 ? zeroText : String(value)}
        onInput={(e) => onInput(e.currentTarget)}
      />
      <IconButton icon="plus" label={`Increase ${label}`} onClick={() => bump(step)} />
    </div>
  );
}

import type { JSX } from 'preact';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}

export function Chip({ label, selected = false, onClick }: ChipProps): JSX.Element {
  return (
    <button type="button" class="chip" aria-pressed={selected} onClick={onClick}>
      {label}
    </button>
  );
}

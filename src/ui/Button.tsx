import type { ComponentChildren, JSX } from 'preact';

export interface ButtonProps {
  children: ComponentChildren;
  onClick?: () => void;
  variant?: 'default' | 'primary' | 'danger' | 'warning';
  disabled?: boolean;
  type?: 'button' | 'submit';
  /** Spoken name when the visible text alone is not enough. */
  ariaLabel?: string;
}

export function Button({
  children,
  onClick,
  variant = 'default',
  disabled,
  type = 'button',
  ariaLabel,
}: ButtonProps): JSX.Element {
  const cls = variant === 'default' ? 'btn' : `btn btn--${variant}`;
  return (
    <button type={type} class={cls} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
      {children}
    </button>
  );
}

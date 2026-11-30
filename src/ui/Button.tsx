import type { ComponentChildren, JSX } from 'preact';

export interface ButtonProps {
  children: ComponentChildren;
  onClick?: () => void;
  variant?: 'default' | 'primary' | 'danger';
  disabled?: boolean;
  type?: 'button' | 'submit';
}

export function Button({
  children,
  onClick,
  variant = 'default',
  disabled,
  type = 'button',
}: ButtonProps): JSX.Element {
  const cls = variant === 'default' ? 'btn' : `btn btn--${variant}`;
  return (
    <button type={type} class={cls} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

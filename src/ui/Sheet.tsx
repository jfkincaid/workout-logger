import type { ComponentChildren, JSX } from 'preact';

export interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ComponentChildren;
}

// A bottom sheet. Tapping the dimmed area closes it.
export function Sheet({ open, title, onClose, children }: SheetProps): JSX.Element | null {
  if (!open) return null;
  return (
    <div
      class="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

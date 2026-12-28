import type { ComponentChildren, JSX } from 'preact';
import { createPortal } from 'preact/compat';
import { useEffect } from 'preact/hooks';

export interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Drawn with the title in one block that can stay pinned while the rest scrolls. */
  header?: ComponentChildren;
  children: ComponentChildren;
}

/** Number of sheets open right now, so closing one of two keeps the page locked. */
let openSheets = 0;

// A bottom sheet. Tapping the dimmed area closes it. It is drawn straight into
// document.body, so it covers the whole screen wherever it is opened from, and
// the page behind it stops scrolling while it is open.
export function Sheet({ open, title, onClose, header, children }: SheetProps): JSX.Element | null {
  useEffect(() => {
    if (!open) return undefined;
    openSheets += 1;
    document.documentElement.classList.add('sheet-open');
    return () => {
      openSheets -= 1;
      if (openSheets <= 0) {
        openSheets = 0;
        document.documentElement.classList.remove('sheet-open');
      }
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div
      class="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title}>
        {header ? (
          <div class="sheet__header">
            <h2>{title}</h2>
            {header}
          </div>
        ) : (
          <h2>{title}</h2>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

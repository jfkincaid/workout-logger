import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';

interface ToastItem {
  id: number;
  message: string;
  action?: { label: string; onClick: () => void };
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((l) => l());
}

// Shows a short message that goes away by itself. <ToastHost /> must be mounted once.
export function showToast(message: string, durationMs = 3000): void {
  addToast({ message }, durationMs);
}

// Like showToast, with a button. Tapping it runs `onClick` and removes the message at once.
export function showActionToast(
  message: string,
  action: { label: string; onClick: () => void },
  durationMs = 8000,
): void {
  addToast({ message, action }, durationMs);
}

function addToast(item: Omit<ToastItem, 'id'>, durationMs: number): void {
  const id = nextId++;
  items = [...items, { id, ...item }];
  emit();
  setTimeout(() => remove(id), durationMs);
}

function remove(id: number): void {
  items = items.filter((t) => t.id !== id);
  emit();
}

export function ToastHost(): JSX.Element {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = (): void => setTick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return (
    <div class="toast-host" role="status" aria-live="polite">
      {items.map((t) => (
        <div class="toast" key={t.id}>
          <span>{t.message}</span>
          {t.action ? (
            <button
              type="button"
              class="toast__action"
              onClick={() => {
                const { onClick } = t.action!;
                remove(t.id);
                onClick();
              }}
            >
              {t.action.label}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}

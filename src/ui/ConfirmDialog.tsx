import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { Button } from './Button';
import { Sheet } from './Sheet';
import { Stack } from './Stack';

export interface ConfirmOptions {
  title: string;
  /** Say what will be lost. */
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface Pending {
  options: ConfirmOptions;
  resolve: (answer: boolean) => void;
}

let pending: Pending | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((l) => l());
}

// Asks the question and resolves true (confirmed) or false (cancelled).
// <ConfirmHost /> must be mounted once, in the app shell.
export function confirm(options: ConfirmOptions): Promise<boolean> {
  pending?.resolve(false); // a newer question replaces an unanswered one
  return new Promise<boolean>((resolve) => {
    pending = { options, resolve };
    emit();
  });
}

function answer(value: boolean): void {
  const current = pending;
  pending = null;
  current?.resolve(value);
  emit();
}

export function ConfirmHost(): JSX.Element {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = (): void => setTick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const o = pending?.options;
  return (
    <Sheet open={o !== undefined} title={o?.title ?? ''} onClose={() => answer(false)}>
      <Stack>
        <p>{o?.message}</p>
        <Stack row>
          <Button onClick={() => answer(false)}>{o?.cancelLabel ?? 'Cancel'}</Button>
          <Button variant={o?.destructive ? 'danger' : 'primary'} onClick={() => answer(true)}>
            {o?.confirmLabel ?? 'OK'}
          </Button>
        </Stack>
      </Stack>
    </Sheet>
  );
}

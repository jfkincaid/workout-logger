import type { JSX } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import { formatDuration, nowIso, secondsBetween } from '../../core/model/time';
import type { IsoDateTime } from '../../core/model/types';
import { Button } from '../../ui';

export interface CardioTimerProps {
  /** When the running piece started. The clock is worked out from this, so a lock loses nothing. */
  startedAt: IsoDateTime;
  onStop: () => void;
  onNext: () => void;
  onCancel: () => void;
  /** True when a box holds a number that can't be saved; Stop and Next are disabled. */
  invalid: boolean;
  /** True while something is being saved; every button is disabled. */
  saving: boolean;
  /** When false there is no Next button and Stop fills the row. */
  showNext?: boolean;
}

/** `Timer 12 minutes 34 seconds`, with hours from an hour up. */
function spokenTime(total: number): string {
  const part = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'}`;
  const h = Math.floor(total / 3600);
  const parts = [part(Math.floor((total % 3600) / 60), 'minute'), part(total % 60, 'second')];
  return ['Timer', ...(h > 0 ? [part(h, 'hour')] : []), ...parts].join(' ');
}

/** The running clock of a timed cardio piece, with Stop, Next (unless hidden) and Cancel under it. */
export function CardioTimer({
  startedAt,
  onStop,
  onNext,
  onCancel,
  invalid,
  saving,
  showNext = true,
}: CardioTimerProps): JSX.Element {
  const [now, setNow] = useState(() => nowIso());
  // A layout effect, so the interval starts the moment the clock is on screen.
  useLayoutEffect(() => {
    const tick = (): void => setNow(nowIso());
    tick();
    // Several times a second, so the clock never visibly skips or lags a second.
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [startedAt]);
  const seconds = secondsBetween(startedAt, now);

  return (
    <div class="cardio-timer">
      <div
        class="cardio-timer__clock"
        role="timer"
        aria-live="off"
        aria-label={spokenTime(seconds)}
      >
        {formatDuration(seconds)}
      </div>
      <div class="set-entry__actions">
        <Button variant="primary" onClick={onStop} disabled={invalid || saving}>
          Stop
        </Button>
        {showNext ? (
          <Button onClick={onNext} disabled={invalid || saving}>
            Next
          </Button>
        ) : null}
      </div>
      <div class="cardio-timer__cancel">
        <Button onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

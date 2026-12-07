import { useEffect } from 'preact/hooks';
import type { ScreenAwake } from '../../core/services/settingsService';
import { useCore } from '../coreContext';

const TIMED_MINUTES: Partial<Record<ScreenAwake, number>> = { '2min': 2, '5min': 5, '10min': 10 };

/**
 * Keeps the screen on while `active` is true, following the "Keep screen on" setting:
 * Off never asks; "During workout" holds until the workout ends; a timed choice holds until
 * that many minutes after the last tap, then lets the phone's own Auto-Lock take over.
 * Lets go when the app is hidden, when `active` turns false, or when the screen closes,
 * and asks again when the app is shown. Where the phone can't do this, it fails quietly.
 */
export function useKeepAwake(active: boolean): void {
  const core = useCore();

  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    let mode: ScreenAwake = 'off';
    let shown = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // Only calls the platform when something changes, so a phone that can't do it is left alone.
    let held = false;
    const apply = (on: boolean): void => {
      if (on === held) return;
      held = on;
      try {
        core.platform.setKeepAwake(on).catch(() => undefined);
      } catch {
        // not supported here
      }
    };
    const stopTimer = (): void => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    // Holds the lock and, for a timed choice, starts the countdown over.
    const hold = (): void => {
      stopTimer();
      if (!shown || mode === 'off') {
        apply(false);
        return;
      }
      apply(true);
      const minutes = TIMED_MINUTES[mode];
      if (minutes !== undefined) {
        timer = setTimeout(() => {
          timer = null;
          apply(false);
        }, minutes * 60_000);
      }
    };

    const refresh = (): void => {
      core.settings.get('screenAwake').then(
        (value) => {
          if (!alive) return;
          mode = value;
          if (mode !== 'off') shown = core.platform.isVisible();
          hold();
        },
        () => undefined,
      );
    };

    const onTap = (): void => {
      if (mode in TIMED_MINUTES && shown) hold();
    };
    const listen = { capture: true, passive: true } as const;
    document.addEventListener('pointerdown', onTap, listen);
    document.addEventListener('keydown', onTap, listen);

    refresh();
    const offSetting = core.settings.onChange((key) => {
      if (key.endsWith('screenAwake') || key.endsWith('keepScreenOn')) refresh();
    });
    const offVisible = core.events.on('app.visible', () => {
      shown = true;
      hold();
    });
    const offHidden = core.events.on('app.hidden', () => {
      shown = false;
      hold();
    });

    return () => {
      alive = false;
      stopTimer();
      // A cleanup that runs after the page has gone has nothing left to remove.
      if (typeof document !== 'undefined') {
        document.removeEventListener('pointerdown', onTap, listen);
        document.removeEventListener('keydown', onTap, listen);
      }
      offSetting();
      offVisible();
      offHidden();
      apply(false);
    };
  }, [core, active]);
}

import { useEffect } from 'preact/hooks';
import { useCore } from '../coreContext';

/**
 * Keeps the screen on while `active` is true and the "Keep screen on" setting is on.
 * Lets go when the app is hidden, when `active` turns false, or when the screen closes,
 * and asks again when the app is shown. Where the phone can't do this, it fails quietly.
 */
export function useKeepAwake(active: boolean): void {
  const core = useCore();

  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    let enabled = false;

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
    const refresh = (): void => {
      core.settings.get('keepScreenOn').then(
        (value) => {
          if (!alive) return;
          enabled = value;
          apply(enabled && core.platform.isVisible());
        },
        () => undefined,
      );
    };

    refresh();
    const offSetting = core.settings.onChange((key) => {
      if (key.endsWith('keepScreenOn')) refresh();
    });
    const offVisible = core.events.on('app.visible', () => {
      if (enabled) apply(true);
    });
    const offHidden = core.events.on('app.hidden', () => {
      if (enabled) apply(false);
    });

    return () => {
      alive = false;
      offSetting();
      offVisible();
      offHidden();
      apply(false);
    };
  }, [core, active]);
}

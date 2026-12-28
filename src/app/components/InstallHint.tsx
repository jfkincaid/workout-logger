import { useState } from 'preact/hooks';
import { useCore } from '../coreContext';
import { Button } from '../../ui';

const DISMISS_KEY = 'install-hint-dismissed';

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberDismissed(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // Storage blocked: the hint comes back next visit, which is fine.
  }
}

/** True in a browser tab; false in the home screen app or when we can't tell. */
function inBrowserTab(isStandalone: () => boolean): boolean {
  try {
    return !isStandalone();
  } catch {
    return false;
  }
}

/** Shown only in a Safari tab, where data is kept apart from the home screen app (docs section 7). */
export function InstallHint() {
  const core = useCore();
  const [hidden, setHidden] = useState(wasDismissed);
  if (hidden || !inBrowserTab(() => core.platform.isStandalone())) return null;
  return (
    <div class="install-hint" role="note">
      <p class="install-hint-title">
        Add to Home Screen and use it from there. Data here is kept separately.
      </p>
      <p class="install-hint-steps">
        In Safari, tap ⋯ beside the address bar (or Share at the bottom on older iPhones), then
        Share, then Add to Home Screen, then Add.
      </p>
      <Button
        onClick={() => {
          rememberDismissed();
          setHidden(true);
        }}
      >
        Dismiss
      </Button>
    </div>
  );
}

import { afterAll, afterEach } from 'vitest';
import { cleanup } from '@testing-library/preact';
import { act } from 'preact/test-utils';

// Preact runs effect cleanups (like useRoute's hashchange listener) from a timer.
// If that timer fires after a test file's jsdom has closed, `window` no longer
// exists and the run fails at random. Unmount after every test, then flush the
// pending effects before the next test or the end of the file.
afterEach(async () => {
  cleanup();
  await act(() => {});
});

// A render that starts outside `act()` (for example from a faked interval or a
// promise that settles late) leaves Preact's 100 ms fallback timer pending. It
// calls `cancelAnimationFrame`, which is gone once the file's jsdom has closed.
// Wait that timer out once, at the end of each file, so nothing is left waiting.
const PREACT_FRAME_FALLBACK_MS = 100;
afterAll(async () => {
  await new Promise<void>((resolve) => setTimeout(resolve, PREACT_FRAME_FALLBACK_MS + 50));
});

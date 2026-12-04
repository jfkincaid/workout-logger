import { afterEach } from 'vitest';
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

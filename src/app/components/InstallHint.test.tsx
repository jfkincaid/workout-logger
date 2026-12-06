import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { createCore } from '../../core';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { InstallHint } from './InstallHint';

function renderWith(standalone: boolean) {
  const { repo } = createMemoryRepository();
  const core = createCore({
    repository: repo as never,
    platform: { isStandalone: () => standalone } as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  return render(
    <CoreContext.Provider value={core}>
      <InstallHint />
    </CoreContext.Provider>,
  );
}

describe('InstallHint', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('shows in a browser tab', () => {
    renderWith(false);
    expect(screen.getByText(/Add to Home Screen and use it from there/)).toBeTruthy();
  });

  it('is hidden in the home screen app', () => {
    renderWith(true);
    expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
  });

  it('stays hidden after Dismiss, even on the next visit', () => {
    renderWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/Add to Home Screen and use/)).toBeNull();
    cleanup();
    renderWith(false);
    expect(screen.queryByText(/Add to Home Screen and use/)).toBeNull();
  });
});

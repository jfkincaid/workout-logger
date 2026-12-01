import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../core';
import { createMemoryRepository } from '../core/services/testRepo';
import { App } from './App';
import { CoreContext } from './coreContext';

vi.mock('./hooks/useUpdatePrompt', () => ({
  useUpdatePrompt: () => ({ updateReady: true, reload: () => undefined }),
}));

describe('update notice', () => {
  afterEach(cleanup);

  it('shows on the start screen but is hidden while a workout is in progress', async () => {
    const { repo } = createMemoryRepository();
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date('2026-12-01T10:00:00Z'),
    });
    render(
      <CoreContext.Provider value={core}>
        <App />
      </CoreContext.Provider>,
    );
    await screen.findByText('Update ready:', { exact: false });
    await core.workouts.startWorkout();
    await waitFor(() => expect(screen.queryByText('Update ready:', { exact: false })).toBeNull());
  });
});

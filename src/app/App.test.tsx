import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { createCore } from '../core';
import { createMemoryRepository } from '../core/services/testRepo';
import { App } from './App';
import { CoreContext } from './coreContext';

describe('App', () => {
  it('shows the app name', () => {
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
    expect(screen.getByText('Workout Logger')).toBeTruthy();
  });
});

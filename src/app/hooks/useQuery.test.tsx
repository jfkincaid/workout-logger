import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/preact';
import { createCore } from '../../core';
import { createMemoryRepository } from '../../core/services/testRepo';
import { CoreContext } from '../coreContext';
import { useQuery } from './useQuery';

function Probe({ read }: { read: () => Promise<number> }) {
  const { data, loading } = useQuery(read, [], { events: ['exercise.changed'] });
  return <p>{loading && data === undefined ? 'loading' : `value ${data}`}</p>;
}

describe('useQuery', () => {
  afterEach(cleanup);

  it('loads, then runs again when a listed event fires', async () => {
    const { repo } = createMemoryRepository();
    const core = createCore({
      repository: repo as never,
      platform: {} as never,
      clock: () => new Date('2026-12-01T10:00:00Z'),
    });
    let n = 0;
    render(
      <CoreContext.Provider value={core}>
        <Probe read={async () => ++n} />
      </CoreContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('value 1')).toBeTruthy());
    await act(async () => {
      await core.events.emit('exercise.changed', { exerciseId: 'x' });
    });
    await waitFor(() => expect(screen.getByText('value 2')).toBeTruthy());
  });
});

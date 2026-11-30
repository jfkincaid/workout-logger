import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { confirm, ConfirmHost } from './ConfirmDialog';

afterEach(cleanup);

describe('ConfirmDialog', () => {
  it('resolves true when confirmed', async () => {
    render(<ConfirmHost />);
    const answer = confirm({ title: 'Discard?', message: 'Lose 3 sets.', confirmLabel: 'Discard' });
    fireEvent.click(await screen.findByText('Discard'));
    expect(await answer).toBe(true);
  });

  it('resolves false when cancelled', async () => {
    render(<ConfirmHost />);
    const answer = confirm({ title: 'Discard?', message: 'Lose 3 sets.' });
    fireEvent.click(await screen.findByText('Cancel'));
    expect(await answer).toBe(false);
  });
});

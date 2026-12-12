import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { SessionEffortSheet } from './SessionEffortSheet';

afterEach(cleanup);

function show(props: Partial<Parameters<typeof SessionEffortSheet>[0]> = {}) {
  const onPick = vi.fn();
  const onClose = vi.fn();
  const onClear = vi.fn();
  render(
    <SessionEffortSheet
      open
      current={undefined}
      mode="finish"
      onPick={onPick}
      onClose={onClose}
      onClear={onClear}
      {...props}
    />,
  );
  return { onPick, onClose, onClear };
}

describe('SessionEffortSheet', () => {
  it('shows the title, the line and 11 rows with the right names', () => {
    show();
    expect(screen.getByRole('dialog', { name: 'How hard was this workout?' })).toBeTruthy();
    expect(screen.getByText('Think of the whole workout.')).toBeTruthy();
    const rows = screen.getAllByRole('button', { pressed: false });
    expect(rows).toHaveLength(11);
    expect(screen.getByRole('button', { name: '0 Rest' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '1 Very, very easy' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '6' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '7 Very hard' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '10 Maximal' })).toBeTruthy();
  });

  it('one tap on a row picks it', () => {
    const { onPick } = show();
    fireEvent.click(screen.getByRole('button', { name: '7 Very hard' }));
    expect(onPick).toHaveBeenCalledWith(7);
  });

  it('marks the current row as pressed', () => {
    show({ current: 7 });
    expect(screen.getByRole('button', { name: '7 Very hard', pressed: true })).toBeTruthy();
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
  });

  it('finish mode: Not now, or Keep 7 once rated', () => {
    const first = show();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(first.onClose).toHaveBeenCalled();
    cleanup();
    const again = show({ current: 7 });
    expect(screen.queryByRole('button', { name: 'Not now' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Keep 7' }));
    expect(again.onClose).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Clear rating' })).toBeNull();
  });

  it('edit mode: Cancel, and Clear rating only when rated', () => {
    show({ mode: 'edit' });
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear rating' })).toBeNull();
    cleanup();
    const rated = show({ mode: 'edit', current: 4 });
    fireEvent.click(screen.getByRole('button', { name: 'Clear rating' }));
    expect(rated.onClear).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(rated.onClose).toHaveBeenCalled();
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { Workout } from '../../core/model/types';
import { WorkoutHeader } from './WorkoutHeader';

vi.mock('../../plugin-host/Slot', () => ({ Slot: () => null }));

afterEach(cleanup);

const workout = { id: 'w1', name: null, startedAt: '2026-12-05T09:00:00Z' } as unknown as Workout;

function open(onDiscard = vi.fn()) {
  render(
    <WorkoutHeader
      workout={workout}
      onRename={() => {}}
      onFinish={() => {}}
      onDiscard={onDiscard}
    />,
  );
  fireEvent.click(screen.getByLabelText('Workout menu'));
  return onDiscard;
}

describe('WorkoutHeader menu', () => {
  it('opens outside the sticky header, and Cancel closes it', () => {
    open();
    const dialog = screen.getByRole('dialog', { name: 'Workout' });
    expect(dialog.closest('.workout-header')).toBeNull();
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Discard workout still discards', () => {
    const onDiscard = open();
    fireEvent.click(screen.getByText('Discard workout'));
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

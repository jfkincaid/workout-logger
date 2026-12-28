import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import type { Workout } from '../../core/model/types';
import { WorkoutHeader } from './WorkoutHeader';

vi.mock('../../plugin-host/Slot', () => ({ Slot: () => null }));

afterEach(cleanup);

const workout = {
  id: 'w1',
  name: null,
  startedAt: '2026-12-05T09:00:00Z',
  pauses: [],
} as unknown as Workout;

function open(onDiscard = vi.fn(), onPause = vi.fn()) {
  render(
    <WorkoutHeader
      workout={workout}
      onRename={() => {}}
      onDiscard={onDiscard}
      onPause={onPause}
      onResume={() => {}}
    />,
  );
  fireEvent.click(screen.getByLabelText('Workout menu'));
  return onDiscard;
}

describe('WorkoutHeader contents', () => {
  it('shows the name, the clock and the menu, and no Finish button', () => {
    open();
    expect(screen.getByLabelText('Rename workout')).toBeTruthy();
    expect(screen.getByLabelText('Elapsed time')).toBeTruthy();
    expect(screen.getByLabelText('Workout menu')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Finish/ })).toBeNull();
  });
});

describe('WorkoutHeader menu', () => {
  it('opens outside the sticky header, and Cancel closes it', () => {
    open();
    const dialog = screen.getByRole('dialog', { name: 'Workout' });
    expect(dialog.closest('.workout-header')).toBeNull();
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Pause workout calls onPause and closes the menu', () => {
    const onPause = vi.fn();
    open(vi.fn(), onPause);
    fireEvent.click(screen.getByText('Pause workout'));
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Pause workout is the yellow warning button', () => {
    open();
    expect(
      screen.getByText('Pause workout').closest('button')?.classList.contains('btn--warning'),
    ).toBe(true);
  });

  it('Discard workout still discards', () => {
    const onDiscard = open();
    fireEvent.click(screen.getByText('Discard workout'));
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('WorkoutHeader paused bar', () => {
  it('is yellow and keeps a blue Resume button', () => {
    const paused = {
      ...workout,
      pauses: [{ startedAt: '2026-12-05T09:10:00Z', endedAt: null, reason: 'paused' }],
    } as unknown as Workout;
    render(
      <WorkoutHeader
        workout={paused}
        onRename={() => {}}
        onDiscard={() => {}}
        onPause={() => {}}
        onResume={() => {}}
      />,
    );
    const bar = screen.getByRole('status');
    expect(bar.classList.contains('workout-header__paused')).toBe(true);
    expect(bar.textContent).toContain('Paused');
    expect(screen.getByLabelText('Resume workout').classList.contains('btn--primary')).toBe(true);
  });
});

describe('WorkoutHeader before the workout starts', () => {
  it('shows Not started and no clock, and the menu has no Pause', () => {
    render(
      <WorkoutHeader
        workout={{ ...workout, notStarted: true }}
        onRename={() => {}}
        onDiscard={() => {}}
        onPause={() => {}}
        onResume={() => {}}
      />,
    );
    expect(screen.getByRole('status').textContent).toBe('Not started');
    expect(screen.queryByLabelText('Elapsed time')).toBeNull();
    fireEvent.click(screen.getByLabelText('Workout menu'));
    expect(screen.getByRole('button', { name: 'Discard workout' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause workout' })).toBeNull();
  });
});

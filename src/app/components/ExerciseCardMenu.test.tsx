import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { ExerciseCardMenu } from './ExerciseCardMenu';

afterEach(cleanup);

describe('ExerciseCardMenu', () => {
  it('has a Cancel button that closes it', () => {
    const onClose = vi.fn();
    const noop = () => {};
    render(
      <ExerciseCardMenu
        open
        exerciseName="Squat"
        hasSets={false}
        restSeconds={undefined}
        onClose={onClose}
        onSwap={noop}
        onAddAfter={noop}
        onMoveUp={noop}
        onMoveDown={noop}
        onRestChange={noop}
        hasNote={false}
        onNote={noop}
        onRemove={noop}
      />,
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers Add note, or Edit note when there is one, between Set rest time and Remove', () => {
    const noop = () => {};
    const props = {
      open: true,
      exerciseName: 'Squat',
      hasSets: false,
      restSeconds: undefined,
      onClose: noop,
      onSwap: noop,
      onAddAfter: noop,
      onMoveUp: noop,
      onMoveDown: noop,
      onRestChange: noop,
      onNote: noop,
      onRemove: noop,
    };
    const { rerender } = render(<ExerciseCardMenu {...props} hasNote={false} />);
    const order = (label: string): number => {
      const text = document.body.textContent ?? '';
      return text.indexOf(label);
    };
    expect(screen.getByText('Add note')).toBeTruthy();
    expect(order('Set rest time')).toBeLessThan(order('Add note'));
    expect(order('Add note')).toBeLessThan(order('Remove'));
    rerender(<ExerciseCardMenu {...props} hasNote />);
    expect(screen.getByText('Edit note')).toBeTruthy();
    expect(screen.queryByText('Add note')).toBeNull();
  });
});

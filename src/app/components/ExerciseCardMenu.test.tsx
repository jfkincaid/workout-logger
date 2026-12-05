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
        onRemove={noop}
      />,
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

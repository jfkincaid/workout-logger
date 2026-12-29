import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { ScreenErrorBoundary } from './ScreenErrorBoundary';

function Broken(): never {
  throw new Error('made-up failure');
}

describe('ScreenErrorBoundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws a child that does not throw', () => {
    render(
      <ScreenErrorBoundary resetKey="/log">
        <p>All fine</p>
      </ScreenErrorBoundary>,
    );
    expect(screen.getByText('All fine')).toBeTruthy();
    expect(screen.queryByText("This screen couldn't open.")).toBeNull();
  });

  it('shows the message and a link to More when a child throws', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ScreenErrorBoundary resetKey="/log">
        <Broken />
      </ScreenErrorBoundary>,
    );
    expect(screen.getByText("This screen couldn't open.")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to More' }).getAttribute('href')).toBe('#/more');
    expect(log).toHaveBeenCalledWith('A screen crashed', expect.any(Error));
  });

  it('draws the children again when resetKey changes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <ScreenErrorBoundary resetKey="/log">
        <Broken />
      </ScreenErrorBoundary>,
    );
    rerender(
      <ScreenErrorBoundary resetKey="/more">
        <p>More screen</p>
      </ScreenErrorBoundary>,
    );
    expect(screen.getByText('More screen')).toBeTruthy();
    expect(screen.queryByText("This screen couldn't open.")).toBeNull();
  });
});

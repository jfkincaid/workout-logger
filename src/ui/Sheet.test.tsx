import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { Sheet } from './Sheet';

afterEach(cleanup);

// Preact runs effect cleanups from a timer after a repaint, so wait for one.
const settle = () => new Promise<void>((r) => setTimeout(r, 100));

const locked = () => document.documentElement.classList.contains('sheet-open');

describe('Sheet', () => {
  it('draws into document.body, outside where it was opened from', () => {
    const { container, rerender } = render(
      <Sheet open title="Menu" onClose={() => {}}>
        <p>Inside</p>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.closest('.overlay')?.parentElement).toBe(document.body);
    rerender(
      <Sheet open={false} title="Menu" onClose={() => {}}>
        <p>Inside</p>
      </Sheet>,
    );
    expect(document.body.querySelector('.overlay')).toBeNull();
  });

  it('draws a header together with the title', () => {
    render(
      <Sheet open title="Menu" onClose={() => {}} header={<p>Pinned</p>}>
        <p>Inside</p>
      </Sheet>,
    );
    const header = screen.getByText('Pinned').closest('.sheet__header');
    expect(header).not.toBeNull();
    expect(header?.contains(screen.getByRole('heading', { name: 'Menu' }))).toBe(true);
    expect(header?.contains(screen.getByText('Inside'))).toBe(false);
  });

  it('closes on a tap on the dimmed area, not inside the sheet', () => {
    const onClose = vi.fn();
    render(
      <Sheet open title="Menu" onClose={onClose}>
        <p>Inside</p>
      </Sheet>,
    );
    fireEvent.click(screen.getByText('Inside'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(document.body.querySelector('.sheet') as Element);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(document.body.querySelector('.overlay') as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('locks the page while open, and keeps the lock until the last sheet closes', async () => {
    const one = render(
      <Sheet open title="One" onClose={() => {}}>
        x
      </Sheet>,
    );
    expect(locked()).toBe(true);
    const two = render(
      <Sheet open title="Two" onClose={() => {}}>
        y
      </Sheet>,
    );
    two.rerender(
      <Sheet open={false} title="Two" onClose={() => {}}>
        y
      </Sheet>,
    );
    await settle();
    expect(locked()).toBe(true);
    one.unmount();
    await settle();
    expect(locked()).toBe(false);
  });

  it('releases the lock when an open sheet is removed', async () => {
    const r = render(
      <Sheet open title="One" onClose={() => {}}>
        x
      </Sheet>,
    );
    await settle();
    expect(locked()).toBe(true);
    r.unmount();
    await settle();
    expect(locked()).toBe(false);
  });

  it('keeps Preact context for what is inside', () => {
    const Ctx = createContext('none');
    function Child() {
      return <p>{useContext(Ctx)}</p>;
    }
    render(
      <Ctx.Provider value="from above">
        <Sheet open title="Menu" onClose={() => {}}>
          <Child />
        </Sheet>
      </Ctx.Provider>,
    );
    expect(screen.getByText('from above')).toBeTruthy();
  });
});

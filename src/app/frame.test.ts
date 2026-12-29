import { describe, expect, it } from 'vitest';
import { isFramed } from './frame';

function fakeWindow(top: (self: object) => object): Window {
  const win = {
    get self() {
      return win;
    },
    get top() {
      return top(win);
    },
  };
  return win as unknown as Window;
}

describe('isFramed', () => {
  it('is false when the window is the top one', () => {
    expect(isFramed(fakeWindow((self) => self))).toBe(false);
  });

  it('is true when the top window is another one', () => {
    expect(isFramed(fakeWindow(() => ({})))).toBe(true);
  });

  it('is true when reading the top window throws', () => {
    const win = fakeWindow(() => {
      throw new Error('blocked');
    });
    expect(isFramed(win)).toBe(true);
  });
});

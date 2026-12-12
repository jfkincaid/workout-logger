import { describe, expect, it } from 'vitest';
import { EFFORT_WORDS, effortText } from './effort';

describe('effort words', () => {
  it('has 11 entries, blank at 6, 8 and 9', () => {
    expect(EFFORT_WORDS).toHaveLength(11);
    expect([6, 8, 9].map((n) => EFFORT_WORDS[n])).toEqual(['', '', '']);
    expect(EFFORT_WORDS.filter((w) => w === '')).toHaveLength(3);
  });

  it('writes a number with its words, or alone when it has none', () => {
    expect(effortText(0)).toBe('0 · Rest');
    expect(effortText(6)).toBe('6');
    expect(effortText(7)).toBe('7 · Very hard');
    expect(effortText(10)).toBe('10 · Maximal');
  });
});

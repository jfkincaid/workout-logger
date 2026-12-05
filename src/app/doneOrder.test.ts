import { describe, expect, it } from 'vitest';
import { displayOrder, markDone, reopen } from './doneOrder';

const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
const ids = (list: { id: string }[]): string[] => list.map((c) => c.id);

describe('doneOrder', () => {
  it('keeps saved order when none are done', () => {
    expect(ids(displayOrder(cards, []))).toEqual(['a', 'b', 'c']);
  });
  it('puts done cards last, in the order marked', () => {
    expect(ids(displayOrder(cards, ['a']))).toEqual(['b', 'c', 'a']);
    expect(ids(displayOrder(cards, ['b', 'a']))).toEqual(['c', 'b', 'a']);
  });
  it('handles all done', () => {
    expect(ids(displayOrder(cards, ['c', 'a', 'b']))).toEqual(['c', 'a', 'b']);
  });
  it('skips unknown ids', () => {
    expect(ids(displayOrder(cards, ['x', 'b']))).toEqual(['a', 'c', 'b']);
  });
  it('marking twice moves to the end', () => {
    expect(markDone(markDone(['a', 'b'], 'c'), 'a')).toEqual(['b', 'c', 'a']);
  });
  it('reopen removes the id', () => {
    expect(reopen(['a', 'b'], 'a')).toEqual(['b']);
    expect(reopen(['a'], 'z')).toEqual(['a']);
  });
});

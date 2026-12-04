import { describe, expect, it } from 'vitest';
import { repsLabel, setText, weightLabel } from './loading';

describe('loading words', () => {
  it('labels the weight field', () => {
    expect(weightLabel({})).toBe('Weight (lb)');
    expect(weightLabel({ weightMeans: 'total' })).toBe('Weight (lb)');
    expect(weightLabel({ weightMeans: 'each' })).toBe('Weight (lb each)');
  });

  it('labels the reps field', () => {
    expect(repsLabel({})).toBe('Reps');
    expect(repsLabel({ sides: 'bilateral' })).toBe('Reps');
    expect(repsLabel({ sides: 'unilateral' })).toBe('Reps (each side)');
  });

  it('writes a set in all four forms', () => {
    expect(setText(185, 8, {})).toBe('185 × 8');
    expect(setText(50, 8, { weightMeans: 'each' })).toBe('50 each × 8');
    expect(setText(50, 8, { sides: 'unilateral' })).toBe('50 × 8 each side');
    expect(setText(25, 8, { weightMeans: 'each', sides: 'unilateral' })).toBe(
      '25 each × 8 each side',
    );
  });
});

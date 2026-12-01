import { describe, expect, it } from 'vitest';
import { isValidName, isValidReps, isValidRir, isValidWeight, normalizeName } from './validation';

describe('weight limits (0 to 2000)', () => {
  it('accepts the edges and decimals', () => {
    expect(isValidWeight(0)).toBe(true);
    expect(isValidWeight(2000)).toBe(true);
    expect(isValidWeight(52.5)).toBe(true);
  });
  it('rejects out of range and non-numbers', () => {
    expect(isValidWeight(-0.1)).toBe(false);
    expect(isValidWeight(2000.1)).toBe(false);
    expect(isValidWeight(Number.NaN)).toBe(false);
    expect(isValidWeight(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('reps limits (integer 0 to 999)', () => {
  it('accepts the edges', () => {
    expect(isValidReps(0)).toBe(true);
    expect(isValidReps(999)).toBe(true);
  });
  it('rejects out of range and non-integers', () => {
    expect(isValidReps(-1)).toBe(false);
    expect(isValidReps(1000)).toBe(false);
    expect(isValidReps(5.5)).toBe(false);
    expect(isValidReps(Number.NaN)).toBe(false);
  });
});

describe('RIR limits (integer 0 to 10 or null)', () => {
  it('accepts null and the edges', () => {
    expect(isValidRir(null)).toBe(true);
    expect(isValidRir(0)).toBe(true);
    expect(isValidRir(10)).toBe(true);
  });
  it('rejects out of range and non-integers', () => {
    expect(isValidRir(-1)).toBe(false);
    expect(isValidRir(11)).toBe(false);
    expect(isValidRir(2.5)).toBe(false);
  });
});

describe('name limits (1 to 80 characters after trimming)', () => {
  it('trims and accepts the edges', () => {
    expect(normalizeName('  Push Day  ')).toBe('Push Day');
    expect(normalizeName('a')).toBe('a');
    expect(normalizeName('x'.repeat(80))).toBe('x'.repeat(80));
    expect(isValidName(` ${'x'.repeat(80)} `)).toBe(true);
  });
  it('rejects empty, blank and too long', () => {
    expect(normalizeName('')).toBeNull();
    expect(normalizeName('   ')).toBeNull();
    expect(normalizeName('x'.repeat(81))).toBeNull();
    expect(isValidName('x'.repeat(81))).toBe(false);
  });
});

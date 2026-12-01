import { describe, expect, it } from 'vitest';
import { LB_PER_KG, convertWeight, formatWeight } from './units';

describe('convertWeight', () => {
  it('converts kg to lb within 0.001', () => {
    expect(Math.abs(convertWeight(100, 'kg', 'lb') - 220.46226)).toBeLessThan(0.001);
    expect(convertWeight(1, 'kg', 'lb')).toBeCloseTo(LB_PER_KG, 3);
  });

  it('converts lb to kg within 0.001', () => {
    expect(Math.abs(convertWeight(225, 'lb', 'kg') - 102.05828)).toBeLessThan(0.001);
  });

  it('round-trips', () => {
    expect(
      Math.abs(convertWeight(convertWeight(137.5, 'lb', 'kg'), 'kg', 'lb') - 137.5),
    ).toBeLessThan(0.001);
  });

  it('returns the value unchanged for the same unit', () => {
    expect(convertWeight(135, 'lb', 'lb')).toBe(135);
  });
});

describe('formatWeight', () => {
  it('trims .0 and keeps up to 1 decimal', () => {
    expect(formatWeight(135, 'lb')).toBe('135 lb');
    expect(formatWeight(135.0, 'lb')).toBe('135 lb');
    expect(formatWeight(52.5, 'kg')).toBe('52.5 kg');
    expect(formatWeight(52.54, 'kg')).toBe('52.5 kg');
    expect(formatWeight(52.96, 'kg')).toBe('53 kg');
    expect(formatWeight(0, 'lb')).toBe('0 lb');
  });
});

import { describe, expect, it } from 'vitest';
import {
  capitalizeWords,
  comparableName,
  isValidDistance,
  isValidEffort,
  isValidIncline,
  isValidLevel,
  isValidName,
  isValidPieceSeconds,
  isValidSpeed,
  isValidReps,
  isValidRir,
  isValidWeight,
  normalizeName,
} from './validation';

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

describe.each([
  { name: 'piece seconds', isValid: isValidPieceSeconds, min: 1, max: 86_400, whole: true },
  { name: 'distance', isValid: isValidDistance, min: 0, max: 1000, whole: false },
  { name: 'speed', isValid: isValidSpeed, min: 0, max: 50, whole: false },
  { name: 'incline', isValid: isValidIncline, min: -10, max: 40, whole: false },
  { name: 'level', isValid: isValidLevel, min: 0, max: 100, whole: false },
  { name: 'effort', isValid: isValidEffort, min: 0, max: 10, whole: true },
])('$name limits', ({ isValid, min, max, whole }) => {
  it('accepts the edges', () => {
    expect(isValid(min)).toBe(true);
    expect(isValid(max)).toBe(true);
  });
  it('rejects one past each end and non-numbers', () => {
    expect(isValid(min - 1)).toBe(false);
    expect(isValid(max + 1)).toBe(false);
    expect(isValid(Number.NaN)).toBe(false);
    expect(isValid(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValid(Number.NEGATIVE_INFINITY)).toBe(false);
  });
  it(whole ? 'rejects fractions' : 'accepts fractions', () => {
    expect(isValid(min + 1.5)).toBe(!whole);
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

describe('capitalizeWords', () => {
  it.each([
    ['cable fly', 'Cable Fly'],
    ['bench press (dumbbell)', 'Bench Press (Dumbbell)'],
    ['lat pulldown (wide/close)', 'Lat Pulldown (Wide/Close)'],
    ['hammer strength iso-lateral row', 'Hammer Strength Iso-lateral Row'],
    ['t-bar row', 'T-bar Row'],
    ['RDL', 'RDL'],
    ['EZ-bar curl', 'EZ-bar Curl'],
    ["farmer's walk", "Farmer's Walk"],
    ['1-arm row', '1-arm Row'],
    ['Hammer Strength', 'Hammer Strength'],
    ['ß row', 'ß Row'],
    ['clean and press', 'Clean and Press'],
    ['and row', 'And Row'],
    ['row with band (in or out)', 'Row with Band (In or Out)'],
    ['push up on bench', 'Push Up on Bench'],
    ['Clean And Press', 'Clean And Press'],
    ['toe raise', 'Toe Raise'],
    ['inverted row', 'Inverted Row'],
    ['squat (to box)', 'Squat (To Box)'],
    ['walk of the farmer', 'Walk of the Farmer'],
  ])('%s -> %s', (input, expected) => {
    expect(capitalizeWords(input)).toBe(expected);
  });
});

describe('comparableName', () => {
  it('ignores case and extra spaces', () => {
    expect(comparableName('  Boxing   (PADS) ')).toBe(comparableName('boxing (pads)'));
    expect(comparableName('Boxing (Pads)')).not.toBe(comparableName('Boxing (Bag)'));
  });
});

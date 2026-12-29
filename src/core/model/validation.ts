export const WEIGHT_MIN = 0;
export const WEIGHT_MAX = 2000;
export const REPS_MIN = 0;
export const REPS_MAX = 999;
export const RIR_MIN = 0;
export const RIR_MAX = 10;
export const NAME_MIN_LENGTH = 1;
export const NAME_MAX_LENGTH = 80;
/** The note boxes stop here. Restore accepts longer notes, and stored ones are never cut. */
export const NOTES_MAX_LENGTH = 2000;
export const PIECE_SECONDS_MIN = 1;
export const PIECE_SECONDS_MAX = 86_400;
export const DISTANCE_MIN = 0;
export const DISTANCE_MAX = 1000;
export const SPEED_MIN = 0;
export const SPEED_MAX = 50;
export const INCLINE_MIN = -10;
export const INCLINE_MAX = 40;
export const LEVEL_MIN = 0;
export const LEVEL_MAX = 100;
export const EFFORT_MIN = 0;
export const EFFORT_MAX = 10;

export function isValidWeight(weight: number): boolean {
  return Number.isFinite(weight) && weight >= WEIGHT_MIN && weight <= WEIGHT_MAX;
}

export function isValidReps(reps: number): boolean {
  return Number.isInteger(reps) && reps >= REPS_MIN && reps <= REPS_MAX;
}

/** RIR is an integer 0 to 10, or null for "not recorded". */
export function isValidRir(rir: number | null): boolean {
  if (rir === null) return true;
  return Number.isInteger(rir) && rir >= RIR_MIN && rir <= RIR_MAX;
}

const isWithin = (value: number, min: number, max: number): boolean =>
  Number.isFinite(value) && value >= min && value <= max;

export function isValidPieceSeconds(seconds: number): boolean {
  return Number.isInteger(seconds) && isWithin(seconds, PIECE_SECONDS_MIN, PIECE_SECONDS_MAX);
}

export function isValidDistance(distance: number): boolean {
  return isWithin(distance, DISTANCE_MIN, DISTANCE_MAX);
}

export function isValidSpeed(speed: number): boolean {
  return isWithin(speed, SPEED_MIN, SPEED_MAX);
}

export function isValidIncline(incline: number): boolean {
  return isWithin(incline, INCLINE_MIN, INCLINE_MAX);
}

export function isValidLevel(level: number): boolean {
  return isWithin(level, LEVEL_MIN, LEVEL_MAX);
}

export function isValidEffort(effort: number): boolean {
  return Number.isInteger(effort) && isWithin(effort, EFFORT_MIN, EFFORT_MAX);
}

/** The trimmed name if it is 1 to 80 characters long, otherwise null. */
export function normalizeName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed.length >= NAME_MIN_LENGTH && trimmed.length <= NAME_MAX_LENGTH ? trimmed : null;
}

export function isValidName(name: string): boolean {
  return normalizeName(name) !== null;
}

/** Names match ignoring case and extra spaces. */
export const comparableName = (name: string): string =>
  (normalizeName(name) ?? name).replace(/\s+/g, ' ').toLowerCase();

const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

/**
 * Upper-cases the first letter of each word, never lowercasing anything.
 * A word starts at the beginning, or right after a space, "(" or "/"; a hyphen or
 * apostrophe does not start one. Small words ("and", "of", ...) stay as typed unless
 * they are the first word of the name or the first word inside parentheses.
 */
export function capitalizeWords(name: string): string {
  return name.replace(/[^ (/]+/g, (word, index: number) => {
    const first = index === 0 || name[index - 1] === '(';
    const bare = word.replace(/[^\p{L}\p{N}'-]+$/u, '').toLowerCase();
    if (!first && SMALL_WORDS.has(bare)) return word;
    const head = Array.from(word)[0] ?? '';
    const upper = head.toUpperCase();
    if (head === upper || upper.length !== head.length) return word;
    return upper + word.slice(head.length);
  });
}

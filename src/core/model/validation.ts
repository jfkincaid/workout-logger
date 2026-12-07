export const WEIGHT_MIN = 0;
export const WEIGHT_MAX = 2000;
export const REPS_MIN = 0;
export const REPS_MAX = 999;
export const RIR_MIN = 0;
export const RIR_MAX = 10;
export const NAME_MIN_LENGTH = 1;
export const NAME_MAX_LENGTH = 80;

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

/** The trimmed name if it is 1 to 80 characters long, otherwise null. */
export function normalizeName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed.length >= NAME_MIN_LENGTH && trimmed.length <= NAME_MAX_LENGTH ? trimmed : null;
}

export function isValidName(name: string): boolean {
  return normalizeName(name) !== null;
}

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

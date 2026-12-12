/**
 * Foster's session-RPE words (Haddad et al. 2017, Table 1), index = number 0 to 10.
 * Rows 6, 8 and 9 have no words. Lives in `src/ui` so a future chart plugin can use the same words.
 */
export const EFFORT_WORDS: readonly string[] = [
  'Rest',
  'Very, very easy',
  'Easy',
  'Moderate',
  'Somewhat hard',
  'Hard',
  '',
  'Very hard',
  '',
  '',
  'Maximal',
];

/** `7 · Very hard`, or just `6` for a number with no words. */
export function effortText(n: number): string {
  const words = EFFORT_WORDS[n];
  return words ? `${n} · ${words}` : String(n);
}

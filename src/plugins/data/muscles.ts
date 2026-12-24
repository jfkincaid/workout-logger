import type { Muscle } from '../../plugin-api';

/** Every muscle, in the order of the `Muscle` type (used for tie-breaks). Copy of History's list. */
export const MUSCLES: readonly Muscle[] = [
  'chest',
  'back',
  'lats',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
  'full_body',
  'other',
];

/** 'lower_back' becomes 'Lower back'. */
export function muscleLabel(m: Muscle): string {
  const text = m.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

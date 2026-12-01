import type { WeightUnit } from './types';

export const LB_PER_KG = 2.2046226218;

/** Convert a weight between units. Only for display or export; never rewrite stored values. */
export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return value;
  return from === 'kg' ? value * LB_PER_KG : value / LB_PER_KG;
}

/** "135 lb", "52.5 kg": up to 1 decimal, a trailing ".0" is dropped. */
export function formatWeight(value: number, unit: WeightUnit): string {
  const rounded = Math.round(value * 10) / 10;
  const text = rounded.toFixed(1).replace(/\.0$/, '');
  return `${text} ${unit}`;
}

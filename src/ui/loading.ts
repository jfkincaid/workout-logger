/** The two exercise settings that change how weight and reps are worded. Absent means the default. */
export interface LoadingLike {
  weightMeans?: 'total' | 'each';
  sides?: 'bilateral' | 'unilateral';
}

/** Label above the weight field. */
export function weightLabel(ex: LoadingLike): string {
  return ex.weightMeans === 'each' ? 'Weight (lb each)' : 'Weight (lb)';
}

/** Label above the reps field. */
export function repsLabel(ex: LoadingLike): string {
  return ex.sides === 'unilateral' ? 'Reps (each side)' : 'Reps';
}

/** "185 × 8", "50 each × 8", "50 × 8 each side" or "25 each × 8 each side". */
export function setText(weight: number, reps: number, ex: LoadingLike): string {
  const w = ex.weightMeans === 'each' ? `${weight} each` : `${weight}`;
  const r = ex.sides === 'unilateral' ? `${reps} each side` : `${reps}`;
  return `${w} × ${r}`;
}

import type { CardioPiece, WorkoutSet } from '../../core/model/types';
import type { PieceInput } from '../../core/services/workoutService';
import type { SetPrefill } from './SetEntryRow';

/** Starting numbers for the next entry row; see fix 19a. */
export function nextPrefill(
  logged: readonly WorkoutSet[], // this card's sets, sorted by order
  lastTime: readonly WorkoutSet[], // last time's sets for this exercise, as lastPerformance returns them
): SetPrefill {
  const warmNow = logged.filter((s) => s.kind === 'warmup').length;
  const workNow = logged.filter((s) => s.kind === 'working').length;
  const warmLast = lastTime.filter((s) => s.kind === 'warmup');
  const workLast = lastTime.filter((s) => s.kind === 'working');

  const warmNext = workNow === 0 ? warmLast[warmNow] : undefined;
  if (warmNext) {
    return { weight: warmNext.weight, reps: warmNext.reps, rir: null, warmup: true };
  }
  const workNext = workLast[workNow];
  if (workNext) {
    return { weight: workNext.weight, reps: workNext.reps, rir: workNext.rir, warmup: false };
  }
  const previous = logged[logged.length - 1];
  if (previous) {
    return { weight: previous.weight, reps: previous.reps, rir: previous.rir, warmup: false };
  }
  return { weight: null, reps: null, rir: null, warmup: false };
}

/** Starting numbers for a cardio entry row; `seconds` is null when there is nothing to copy. */
export type PiecePrefill = Omit<PieceInput, 'seconds'> & { seconds: number | null };

/** Last time's piece at the same position, else the piece just logged, else blank but for the time. */
export function cardioPrefill(
  logged: readonly CardioPiece[], // this card's pieces, in order
  lastTime: readonly CardioPiece[], // last time's pieces, as lastPerformance returns them
  defaultSeconds: number | null = null, // the time to start from with nothing to copy
): PiecePrefill {
  const source = lastTime[logged.length] ?? logged[logged.length - 1];
  if (!source) {
    return {
      seconds: defaultSeconds,
      distance: null,
      speed: null,
      incline: null,
      level: null,
      effort: null,
    };
  }
  const { seconds, distance, speed, incline, level, effort } = source;
  return { seconds, distance, speed, incline, level, effort };
}

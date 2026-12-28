import type { IsoDateTime, Workout, WorkoutPause } from './types';

type WithPauses = Pick<Workout, 'startedAt' | 'pauses' | 'notStarted'>;

/** True when the workout's last pause is still open. */
export function isPaused(workout: Pick<Workout, 'pauses'>): boolean {
  const last = workout.pauses[workout.pauses.length - 1];
  return last !== undefined && last.endedAt === null;
}

/** True when the workout was finished and then resumed (it has a `reopened` pause). */
export function isReopened(workout: Pick<Workout, 'pauses'>): boolean {
  return workout.pauses.some((p) => p.reason === 'reopened');
}

/** Total paused time in ms. An open pause counts up to `now`. */
export function pausedMs(workout: Pick<Workout, 'pauses'>, now: Date | number): number {
  const nowMs = typeof now === 'number' ? now : now.getTime();
  let total = 0;
  for (const p of workout.pauses) {
    const start = Date.parse(p.startedAt);
    const end = p.endedAt === null ? nowMs : Date.parse(p.endedAt);
    total += Math.max(0, end - start);
  }
  return total;
}

/** Workout time: `end` minus the start, minus paused time. Never below 0; 0 before the start. */
export function activeMs(workout: WithPauses, end: Date | number): number {
  if (workout.notStarted) return 0;
  const endMs = typeof end === 'number' ? end : end.getTime();
  return Math.max(0, endMs - Date.parse(workout.startedAt) - pausedMs(workout, endMs));
}

/** Drops pauses that start at or after `finishedAt`; closes or cuts any that run past it. */
export function clampPauses(pauses: WorkoutPause[], finishedAt: IsoDateTime): WorkoutPause[] {
  const limit = Date.parse(finishedAt);
  const result: WorkoutPause[] = [];
  for (const p of pauses) {
    if (Date.parse(p.startedAt) >= limit) continue;
    if (p.endedAt === null || Date.parse(p.endedAt) > limit) {
      result.push({ ...p, endedAt: finishedAt });
    } else {
      result.push({ ...p });
    }
  }
  return result;
}

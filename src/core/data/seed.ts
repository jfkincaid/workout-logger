import type { Repository } from '../../storage/repository';
import { newId } from '../model/ids';
import { nowIso, systemClock, type Clock } from '../model/time';
import type { Equipment, Exercise, Muscle } from '../model/types';
import exerciseList from './exercises.json';

export interface BuiltinExercise {
  key: string;
  name: string;
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
}

export const builtinExercises = exerciseList as BuiltinExercise[];

/**
 * Adds every built-in exercise that is not stored yet (matched by `builtinKey`).
 * Never changes or deletes an existing one, so a user's archived built-ins stay archived.
 * Safe to run at every boot. Returns how many it added.
 */
export type SeedRepository = Pick<Repository, 'transaction' | 'listExercises' | 'putExercise'>;

export async function seedExercises(
  repo: SeedRepository,
  clock: Clock = systemClock,
): Promise<number> {
  return repo.transaction(async () => {
    const existing = await repo.listExercises({ includeArchived: true });
    const have = new Set<string>();
    for (const e of existing) {
      if (e.builtinKey) have.add(e.builtinKey);
    }
    let added = 0;
    for (const entry of builtinExercises) {
      if (have.has(entry.key)) continue;
      const now = nowIso(clock);
      const exercise: Exercise = {
        id: newId(),
        name: entry.name,
        equipment: entry.equipment,
        primaryMuscle: entry.primaryMuscle,
        secondaryMuscles: [...entry.secondaryMuscles],
        source: 'builtin',
        builtinKey: entry.key,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      await repo.putExercise(exercise);
      added += 1;
    }
    return added;
  });
}

import type { Repository } from '../../storage/repository';
import { newId } from '../model/ids';
import { nowIso, systemClock, type Clock } from '../model/time';
import type {
  CardioSetting,
  CardioStyle,
  Equipment,
  Exercise,
  ExerciseType,
  Muscle,
  Sides,
  WeightMeans,
} from '../model/types';
import { comparableName } from '../model/validation';
import exerciseList from './exercises.json';

export interface BuiltinExercise {
  key: string;
  name: string;
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  weightMeans?: WeightMeans;
  sides?: Sides;
  type?: ExerciseType;
  cardioSettings?: CardioSetting[];
  cardioStyle?: CardioStyle;
}

export const builtinExercises = exerciseList as BuiltinExercise[];

/**
 * Adds every built-in exercise that is not stored yet (matched by `builtinKey`), unless a stored
 * exercise, archived too, already has its name (ignoring case and extra spaces): that one is left
 * out, so seeding never makes a duplicate name, and is added at a later boot once the other
 * exercise is renamed. For one that is stored, only `weightMeans`, `sides`, `type`, `cardioSettings` and `cardioStyle` are brought
 * in line with the list (set when the list has them, removed when it doesn't), because built-ins cannot be edited.
 * Nothing else changes, so a user's archived built-ins stay archived, and a record is written only
 * when something changed.
 * Safe to run at every boot. Returns how many it added.
 */
export type SeedRepository = Pick<Repository, 'transaction' | 'listExercises' | 'putExercise'>;

export async function seedExercises(
  repo: SeedRepository,
  clock: Clock = systemClock,
): Promise<number> {
  return repo.transaction(async () => {
    const existing = await repo.listExercises({ includeArchived: true });
    const have = new Map<string, Exercise>();
    const names = new Set(existing.map((e) => comparableName(e.name)));
    for (const e of existing) {
      if (e.builtinKey) have.set(e.builtinKey, e);
    }
    let added = 0;
    for (const entry of builtinExercises) {
      const stored = have.get(entry.key);
      if (stored) {
        if (
          stored.weightMeans === entry.weightMeans &&
          stored.sides === entry.sides &&
          stored.type === entry.type &&
          stored.cardioSettings?.join() === entry.cardioSettings?.join() &&
          stored.cardioStyle === entry.cardioStyle
        ) {
          continue;
        }
        const next: Exercise = { ...stored, updatedAt: nowIso(clock) };
        delete next.weightMeans;
        delete next.sides;
        delete next.type;
        delete next.cardioSettings;
        delete next.cardioStyle;
        if (entry.weightMeans) next.weightMeans = entry.weightMeans;
        if (entry.sides) next.sides = entry.sides;
        if (entry.type) next.type = entry.type;
        if (entry.cardioSettings) next.cardioSettings = [...entry.cardioSettings];
        if (entry.cardioStyle) next.cardioStyle = entry.cardioStyle;
        await repo.putExercise(next);
        continue;
      }
      if (names.has(comparableName(entry.name))) continue;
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
      if (entry.weightMeans) exercise.weightMeans = entry.weightMeans;
      if (entry.sides) exercise.sides = entry.sides;
      if (entry.type) exercise.type = entry.type;
      if (entry.cardioSettings) exercise.cardioSettings = [...entry.cardioSettings];
      if (entry.cardioStyle) exercise.cardioStyle = entry.cardioStyle;
      await repo.putExercise(exercise);
      added += 1;
    }
    return added;
  });
}

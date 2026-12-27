import type { Repository } from '../../storage/repository';
import type { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { newId } from '../model/ids';
import { nowIso, type Clock } from '../model/time';
import type {
  CardioSetting,
  Equipment,
  Exercise,
  ExerciseType,
  Id,
  Muscle,
  Sides,
  WeightMeans,
} from '../model/types';
import { capitalizeWords, normalizeName } from '../model/validation';
import { BuiltinExerciseLocked, NotFoundError, ValidationError } from './errors';

export interface NewExercise {
  name: string;
  equipment: Equipment;
  primaryMuscle: Muscle;
  secondaryMuscles?: Muscle[];
  weightMeans?: WeightMeans;
  sides?: Sides;
  /** Set when the exercise is made and never changed; absent = 'strength'. */
  type?: ExerciseType;
  /** Cardio only: the machine settings the entry row offers. */
  cardioSettings?: CardioSetting[];
  notes?: string;
}

export type ExerciseEdit = Partial<NewExercise>;

export interface ExerciseService {
  /** For the picker: archived exercises are hidden unless asked for. Sorted by name. */
  list(opts?: { includeArchived?: boolean }): Promise<Exercise[]>;
  get(id: Id): Promise<Exercise | undefined>;
  createCustom(input: NewExercise): Promise<Exercise>;
  /** Custom exercises only; built-ins throw `BuiltinExerciseLocked`. */
  editCustom(id: Id, changes: ExerciseEdit): Promise<Exercise>;
  /** Works on built-in and custom exercises. */
  archive(id: Id): Promise<Exercise>;
  unarchive(id: Id): Promise<Exercise>;
}

export interface ExerciseServiceDeps {
  repository: Pick<Repository, 'getExercise' | 'listExercises' | 'putExercise'>;
  events: EventBus<CoreEvents>;
  clock: Clock;
}

/** Names match ignoring case and extra spaces. */
const comparable = (name: string): string =>
  (normalizeName(name) ?? name).replace(/\s+/g, ' ').toLowerCase();

export function createExerciseService(deps: ExerciseServiceDeps): ExerciseService {
  const { repository, events, clock } = deps;

  const require = async (id: Id): Promise<Exercise> => {
    const found = await repository.getExercise(id);
    if (!found) throw new NotFoundError(`Exercise ${id} not found`);
    return found;
  };

  const cleanName = (name: string): string => {
    const clean = normalizeName(name);
    if (clean === null) throw new ValidationError('Name must be 1 to 80 characters');
    return clean;
  };

  /** Stores only non-default values: 'total' and 'bilateral' remove the key. */
  const applyLoading = (
    target: Exercise,
    input: Pick<NewExercise, 'weightMeans' | 'sides'>,
  ): void => {
    if (input.weightMeans !== undefined) {
      if (input.weightMeans !== 'total' && input.weightMeans !== 'each')
        throw new ValidationError('Weight means must be "total" or "each"');
      if (input.weightMeans === 'each') target.weightMeans = 'each';
      else delete target.weightMeans;
    }
    if (input.sides !== undefined) {
      if (input.sides !== 'bilateral' && input.sides !== 'unilateral')
        throw new ValidationError('Sides must be "bilateral" or "unilateral"');
      if (input.sides === 'unilateral') target.sides = 'unilateral';
      else delete target.sides;
    }
  };

  /** Stores a copy in the order given; an empty list removes the key. */
  const applyCardioSettings = (target: Exercise, settings: CardioSetting[] | undefined): void => {
    if (settings === undefined) return;
    if (target.type !== 'cardio')
      throw new ValidationError('Only a cardio exercise has settings to log');
    if (settings.some((s) => s !== 'speed' && s !== 'incline' && s !== 'level'))
      throw new ValidationError('Settings to log must be "speed", "incline" or "level"');
    if (new Set(settings).size !== settings.length)
      throw new ValidationError('A setting to log is listed twice');
    if (settings.length > 0) target.cardioSettings = [...settings];
    else delete target.cardioSettings;
  };

  /** Throws when another exercise (built-in or custom, archived too) already has this name. */
  const refuseDuplicate = async (name: string, selfId: Id | null): Promise<void> => {
    const wanted = comparable(name);
    const all = await repository.listExercises({ includeArchived: true });
    if (all.some((e) => e.id !== selfId && comparable(e.name) === wanted))
      throw new ValidationError('You already have an exercise with this name.');
  };

  const setArchived = async (id: Id, archived: boolean): Promise<Exercise> => {
    const current = await require(id);
    const next: Exercise = { ...current, archived, updatedAt: nowIso(clock) };
    await repository.putExercise(next);
    await events.emit('exercise.changed', { exerciseId: id });
    return next;
  };

  return {
    async list(opts) {
      const all = await repository.listExercises({
        includeArchived: opts?.includeArchived ?? false,
      });
      const visible = opts?.includeArchived ? all : all.filter((e) => !e.archived);
      return [...visible].sort((a, b) => a.name.localeCompare(b.name));
    },

    get: (id) => repository.getExercise(id),

    async createCustom(input) {
      const now = nowIso(clock);
      const name = capitalizeWords(cleanName(input.name));
      await refuseDuplicate(name, null);
      const exercise: Exercise = {
        id: newId(),
        name,
        equipment: input.equipment,
        primaryMuscle: input.primaryMuscle,
        secondaryMuscles: [...(input.secondaryMuscles ?? [])],
        source: 'custom',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      if (input.type !== undefined && input.type !== 'strength' && input.type !== 'cardio')
        throw new ValidationError('Type must be "strength" or "cardio"');
      if (input.type === 'cardio') exercise.type = 'cardio';
      else applyLoading(exercise, input);
      applyCardioSettings(exercise, input.cardioSettings);
      if (input.notes !== undefined && input.notes.trim() !== '')
        exercise.notes = input.notes.trim();
      await repository.putExercise(exercise);
      await events.emit('exercise.changed', { exerciseId: exercise.id });
      return exercise;
    },

    async editCustom(id, changes) {
      const current = await require(id);
      if (current.source === 'builtin') {
        throw new BuiltinExerciseLocked(
          'Built-in exercises cannot be edited; archive them instead',
        );
      }
      if (changes.type !== undefined && changes.type !== (current.type ?? 'strength'))
        throw new ValidationError("An exercise's type is set when it is made");
      const next: Exercise = { ...current, updatedAt: nowIso(clock) };
      if (changes.name !== undefined) {
        const typed = cleanName(changes.name);
        if (typed !== current.name) {
          const name = capitalizeWords(typed);
          // A capitals-only rename can't make a new duplicate.
          if (comparable(name) !== comparable(current.name)) await refuseDuplicate(name, id);
          next.name = name;
        }
      }
      if (changes.equipment !== undefined) next.equipment = changes.equipment;
      if (changes.primaryMuscle !== undefined) next.primaryMuscle = changes.primaryMuscle;
      if (changes.secondaryMuscles !== undefined)
        next.secondaryMuscles = [...changes.secondaryMuscles];
      if (next.type !== 'cardio') applyLoading(next, changes);
      applyCardioSettings(next, changes.cardioSettings);
      if (changes.notes !== undefined) {
        if (changes.notes.trim() === '') delete next.notes;
        else next.notes = changes.notes.trim();
      }
      await repository.putExercise(next);
      await events.emit('exercise.changed', { exerciseId: id });
      return next;
    },

    archive: (id) => setArchived(id, true),
    unarchive: (id) => setArchived(id, false),
  };
}

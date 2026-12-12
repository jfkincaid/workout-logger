import type { Repository } from '../../storage/repository';
import type { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { newId } from '../model/ids';
import { nowIso, type Clock } from '../model/time';
import type { Id, Routine, RoutineItem, WorkoutExercise } from '../model/types';
import { isValidReps, normalizeName } from '../model/validation';
import { NotFoundError, ValidationError } from './errors';

/** Changes to an item's targets. `undefined` leaves a field alone; `null` clears it. */
export interface RoutineItemTargets {
  targetSets?: number | null;
  targetReps?: number | null;
  restSeconds?: number | null;
}

/** One exercise named in a routine diff. */
export interface DiffExercise {
  exerciseId: Id;
  name: string;
}

/** What a finished workout changed in the exercise list of its routine. Sets and weights don't count. */
export interface RoutineDiff {
  /** In the workout, not in the routine. */
  added: DiffExercise[];
  /** In the routine, not in the workout. */
  removed: DiffExercise[];
  /** A routine slot that now holds a different exercise. */
  swapped: Array<{ from: DiffExercise; to: DiffExercise }>;
  /** The exercises that stayed are in a different order. */
  reordered: boolean;
}

export function isRoutineDiffEmpty(diff: RoutineDiff): boolean {
  return (
    diff.added.length === 0 &&
    diff.removed.length === 0 &&
    diff.swapped.length === 0 &&
    !diff.reordered
  );
}

export interface RoutineService {
  /** Archived routines are hidden unless asked for. Sorted by name. */
  list(opts?: { includeArchived?: boolean }): Promise<Routine[]>;
  get(id: Id): Promise<Routine | undefined>;
  create(name: string): Promise<Routine>;
  rename(id: Id, name: string): Promise<Routine>;
  addItem(routineId: Id, exerciseId: Id): Promise<Routine>;
  removeItem(routineId: Id, itemId: Id): Promise<Routine>;
  /** Moves an item to a 0-based position. */
  moveItem(routineId: Id, itemId: Id, toIndex: number): Promise<Routine>;
  setItemTargets(routineId: Id, itemId: Id, targets: RoutineItemTargets): Promise<Routine>;
  archive(id: Id): Promise<Routine>;
  unarchive(id: Id): Promise<Routine>;
  /** A copy named "<name> copy" (cut to 80 characters), with new ids, not archived. */
  duplicate(id: Id): Promise<Routine>;
  /**
   * Compares the workout's exercise list with its routine's items, matching by `routineItemId`.
   * Returns an empty diff when the routine was deleted or archived, or the workout has none.
   * With `ignoreOrder` the diff never reports a reorder.
   */
  diffWithWorkout(
    routineId: Id,
    workoutId: Id,
    opts?: { ignoreOrder?: boolean },
  ): Promise<RoutineDiff>;
  /**
   * Rebuilds the routine's items from the workout's exercise list. Items that stayed (matched by
   * `routineItemId`) keep their id, targets and rest; new exercises get no targets. With
   * `opts.order` (workout exercise ids), those rows come first in that order, then any others in
   * their stored order; ids not in the workout are skipped.
   */
  applyWorkoutToRoutine(routineId: Id, workoutId: Id, opts?: { order?: Id[] }): Promise<Routine>;
}

export interface RoutineServiceDeps {
  repository: Pick<
    Repository,
    | 'getRoutine'
    | 'listRoutines'
    | 'putRoutine'
    | 'getExercise'
    | 'getWorkout'
    | 'listWorkoutExercises'
    | 'putWorkoutExercise'
  >;
  events: EventBus<CoreEvents>;
  clock: Clock;
}

const MAX_TARGET_SETS = 99;
const MAX_REST_SECONDS = 3600;

export function createRoutineService(deps: RoutineServiceDeps): RoutineService {
  const { repository, events, clock } = deps;

  const require = async (id: Id): Promise<Routine> => {
    const found = await repository.getRoutine(id);
    if (!found) throw new NotFoundError(`Routine ${id} not found`);
    return found;
  };

  const cleanName = (name: string): string => {
    const clean = normalizeName(name);
    if (clean === null) throw new ValidationError('Name must be 1 to 80 characters');
    return clean;
  };

  const renumber = (items: RoutineItem[]): RoutineItem[] =>
    items.map((item, order) => ({ ...item, order }));

  const save = async (routine: Routine): Promise<Routine> => {
    const next: Routine = { ...routine, updatedAt: nowIso(clock) };
    await repository.putRoutine(next);
    await events.emit('routine.changed', { routineId: next.id });
    return next;
  };

  const sortedItems = (r: Routine): RoutineItem[] => [...r.items].sort((a, b) => a.order - b.order);

  const setArchived = async (id: Id, archived: boolean): Promise<Routine> => {
    const current = await require(id);
    return save({ ...current, archived });
  };

  const workoutRows = async (workoutId: Id): Promise<WorkoutExercise[]> => {
    if (!(await repository.getWorkout(workoutId))) {
      throw new NotFoundError(`Workout ${workoutId} not found`);
    }
    return (await repository.listWorkoutExercises(workoutId)).sort((a, b) => a.order - b.order);
  };

  const describe = async (exerciseId: Id): Promise<DiffExercise> => ({
    exerciseId,
    name: (await repository.getExercise(exerciseId))?.name ?? 'Unknown exercise',
  });

  return {
    async list(opts) {
      const all = await repository.listRoutines({
        includeArchived: opts?.includeArchived ?? false,
      });
      const visible = opts?.includeArchived ? all : all.filter((r) => !r.archived);
      return [...visible].sort((a, b) => a.name.localeCompare(b.name));
    },

    get: (id) => repository.getRoutine(id),

    async create(name) {
      const now = nowIso(clock);
      const routine: Routine = {
        id: newId(),
        name: cleanName(name),
        items: [],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      await repository.putRoutine(routine);
      await events.emit('routine.changed', { routineId: routine.id });
      return routine;
    },

    async rename(id, name) {
      const current = await require(id);
      return save({ ...current, name: cleanName(name) });
    },

    async addItem(routineId, exerciseId) {
      const current = await require(routineId);
      if (!(await repository.getExercise(exerciseId))) {
        throw new NotFoundError(`Exercise ${exerciseId} not found`);
      }
      const items = sortedItems(current);
      items.push({ id: newId(), exerciseId, order: items.length });
      return save({ ...current, items: renumber(items) });
    },

    async removeItem(routineId, itemId) {
      const current = await require(routineId);
      const items = sortedItems(current);
      if (!items.some((i) => i.id === itemId)) {
        throw new NotFoundError(`Routine item ${itemId} not found`);
      }
      return save({ ...current, items: renumber(items.filter((i) => i.id !== itemId)) });
    },

    async moveItem(routineId, itemId, toIndex) {
      const current = await require(routineId);
      const items = sortedItems(current);
      const from = items.findIndex((i) => i.id === itemId);
      if (from < 0) throw new NotFoundError(`Routine item ${itemId} not found`);
      if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= items.length) {
        throw new ValidationError('That position is outside the routine');
      }
      const [moved] = items.splice(from, 1);
      items.splice(toIndex, 0, moved!);
      return save({ ...current, items: renumber(items) });
    },

    async setItemTargets(routineId, itemId, targets) {
      const current = await require(routineId);
      const { targetSets, targetReps, restSeconds } = targets;
      if (
        typeof targetSets === 'number' &&
        !(Number.isInteger(targetSets) && targetSets >= 1 && targetSets <= MAX_TARGET_SETS)
      ) {
        throw new ValidationError(
          `Target sets must be a whole number from 1 to ${MAX_TARGET_SETS}`,
        );
      }
      if (typeof targetReps === 'number' && !(isValidReps(targetReps) && targetReps >= 1)) {
        throw new ValidationError('Target reps must be a whole number from 1 to 999');
      }
      if (
        typeof restSeconds === 'number' &&
        !(Number.isInteger(restSeconds) && restSeconds >= 0 && restSeconds <= MAX_REST_SECONDS)
      ) {
        throw new ValidationError('Rest must be a whole number of seconds from 0 to 3600');
      }
      const items = sortedItems(current);
      const index = items.findIndex((i) => i.id === itemId);
      if (index < 0) throw new NotFoundError(`Routine item ${itemId} not found`);
      const item: RoutineItem = { ...items[index]! };
      const apply = (
        key: 'targetSets' | 'targetReps' | 'restSeconds',
        value: number | null | undefined,
      ) => {
        if (value === undefined) return;
        if (value === null) delete item[key];
        else item[key] = value;
      };
      apply('targetSets', targetSets);
      apply('targetReps', targetReps);
      apply('restSeconds', restSeconds);
      items[index] = item;
      return save({ ...current, items });
    },

    archive: (id) => setArchived(id, true),
    unarchive: (id) => setArchived(id, false),

    async duplicate(id) {
      const current = await require(id);
      const now = nowIso(clock);
      const suffix = ' copy';
      const base = current.name.slice(0, 80 - suffix.length).trimEnd();
      const copy: Routine = {
        id: newId(),
        name: `${base}${suffix}`,
        items: renumber(sortedItems(current)).map((item) => ({ ...item, id: newId() })),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      if (current.notes !== undefined) copy.notes = current.notes;
      await repository.putRoutine(copy);
      await events.emit('routine.changed', { routineId: copy.id });
      return copy;
    },

    async diffWithWorkout(routineId, workoutId, opts) {
      const rows = await workoutRows(workoutId);
      const routine = await repository.getRoutine(routineId);
      const diff: RoutineDiff = { added: [], removed: [], swapped: [], reordered: false };
      if (!routine || routine.archived) return diff;
      const items = sortedItems(routine);
      const itemById = new Map(items.map((i) => [i.id, i]));
      const keptIds: string[] = [];
      for (const row of rows) {
        const item = row.routineItemId === null ? undefined : itemById.get(row.routineItemId);
        if (!item) {
          diff.added.push(await describe(row.exerciseId));
        } else {
          keptIds.push(item.id);
          if (item.exerciseId !== row.exerciseId) {
            diff.swapped.push({
              from: await describe(item.exerciseId),
              to: await describe(row.exerciseId),
            });
          }
        }
      }
      const kept = new Set(keptIds);
      for (const item of items) {
        if (!kept.has(item.id)) diff.removed.push(await describe(item.exerciseId));
      }
      const routineOrder = items.filter((i) => kept.has(i.id)).map((i) => i.id);
      diff.reordered = !opts?.ignoreOrder && routineOrder.some((id, i) => id !== keptIds[i]);
      return diff;
    },

    async applyWorkoutToRoutine(routineId, workoutId, opts) {
      const current = await require(routineId);
      let rows = await workoutRows(workoutId);
      if (opts?.order) {
        const byId = new Map(rows.map((r) => [r.id, r]));
        const listed = opts.order.flatMap((id) => {
          const row = byId.get(id);
          byId.delete(id);
          return row ? [row] : [];
        });
        rows = [...listed, ...rows.filter((r) => byId.has(r.id))];
      }
      const itemById = new Map(current.items.map((i) => [i.id, i]));
      const linked: WorkoutExercise[] = [];
      const items: RoutineItem[] = rows.map((row, order) => {
        const old = row.routineItemId === null ? undefined : itemById.get(row.routineItemId);
        if (old) return { ...old, exerciseId: row.exerciseId, order };
        const item: RoutineItem = { id: newId(), exerciseId: row.exerciseId, order };
        linked.push({ ...row, routineItemId: item.id });
        return item;
      });
      // Tie new exercises to their new items, so a resumed workout's second Finish doesn't ask again.
      for (const row of linked) await repository.putWorkoutExercise(row);
      return save({ ...current, items });
    },
  };
}

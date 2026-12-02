import type { Repository } from '../../storage/repository';
import type { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { newId } from '../model/ids';
import { nowIso, type Clock } from '../model/time';
import type { Id, Routine, RoutineItem } from '../model/types';
import { isValidReps, normalizeName } from '../model/validation';
import { NotFoundError, ValidationError } from './errors';

/** Changes to an item's targets. `undefined` leaves a field alone; `null` clears it. */
export interface RoutineItemTargets {
  targetSets?: number | null;
  targetReps?: number | null;
  restSeconds?: number | null;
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
}

export interface RoutineServiceDeps {
  repository: Pick<Repository, 'getRoutine' | 'listRoutines' | 'putRoutine' | 'getExercise'>;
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
  };
}

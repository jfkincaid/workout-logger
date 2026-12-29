import type { Repository } from '../../storage/repository';
import type { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { newId } from '../model/ids';
import { clampPauses, isPaused } from '../model/pauses';
import { currentTimeZone, localDateOf, nowIso, type Clock } from '../model/time';
import type {
  CardioPiece,
  Id,
  IsoDateTime,
  SetKind,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../model/types';
import {
  isValidDistance,
  isValidEffort,
  isValidIncline,
  isValidLevel,
  isValidPieceSeconds,
  isValidReps,
  isValidRir,
  isValidSpeed,
  isValidWeight,
  normalizeName,
  PIECE_SECONDS_MAX,
} from '../model/validation';
import {
  ActiveWorkoutExists,
  NotFoundError,
  SwapNotAllowed,
  ValidationError,
  WorkoutNotInProgress,
} from './errors';
import { actualOrder } from './actualOrder';
import type { SettingsService } from './settingsService';
import type { Platform } from '../../platform/platform';

export interface SetInput {
  weight: number;
  reps: number;
  rir: number | null;
  kind: SetKind;
}

export interface SetEdit {
  weight?: number;
  reps?: number;
  rir?: number | null;
  kind?: SetKind;
  notes?: string;
  completedAt?: IsoDateTime;
}

export interface PieceInput {
  seconds: number;
  distance: number | null;
  speed: number | null;
  incline: number | null;
  level: number | null;
  effort: number | null;
}

export type PieceEdit = Partial<PieceInput> & { completedAt?: IsoDateTime };

/** What a timed piece records besides its time, which the timer works out. */
export type TimedPieceInput = Omit<PieceInput, 'seconds'>;

const NO_EXTRAS: TimedPieceInput = {
  distance: null,
  speed: null,
  incline: null,
  level: null,
  effort: null,
};

export interface WorkoutService {
  /**
   * Refuses (`ActiveWorkoutExists`) if one is already in progress. With `routineId`, the routine's
   * items are copied into workout exercises (with `routineItemId` and rest seconds) and the
   * workout is named after the routine. The routine itself is never changed. The new workout is
   * not started (`notStarted`): `beginWorkout` or the first thing logged starts its clock.
   */
  startWorkout(opts?: { routineId?: Id | null }): Promise<Workout>;
  getActive(): Promise<Workout | undefined>;
  /**
   * Starts the clock of a workout that hasn't started: `startedAt`, `localDate` and `timeZone` are
   * set from now. `logSet`, `logPiece`, `repeatPieces` and `startCardioTimer` do the same first.
   * Emits `workout.begun`.
   */
  beginWorkout(workoutId: Id): Promise<Workout>;

  addExercise(
    workoutId: Id,
    exerciseId: Id,
    opts?: { afterWorkoutExerciseId?: Id },
  ): Promise<WorkoutExercise>;
  removeExercise(workoutExerciseId: Id): Promise<void>;
  /** Only while the exercise has no sets, no pieces and no running timer; otherwise throws `SwapNotAllowed`. */
  swapExercise(workoutExerciseId: Id, newExerciseId: Id): Promise<WorkoutExercise>;
  moveExercise(workoutExerciseId: Id, direction: 'up' | 'down'): Promise<void>;
  /** `undefined` clears the override so the default applies again. */
  setRestSeconds(workoutExerciseId: Id, seconds: number | undefined): Promise<void>;
  /** Sets a workout exercise's note; text is trimmed, and an empty note removes the key. */
  setExerciseNote(workoutExerciseId: Id, note: string): Promise<void>;

  logSet(workoutExerciseId: Id, input: SetInput): Promise<WorkoutSet>;
  editSet(workoutExerciseId: Id, setId: Id, changes: SetEdit): Promise<WorkoutSet>;
  /** The remaining sets are renumbered so `order` has no gaps. */
  deleteSet(workoutExerciseId: Id, setId: Id): Promise<void>;

  /**
   * Adds one timed piece to a cardio exercise (`ValidationError` on a strength one). Distance is
   * in miles. Like `logSet`, it ends a pause.
   */
  logPiece(workoutExerciseId: Id, input: PieceInput): Promise<CardioPiece>;
  /** Logs `count` copies of the same piece (1 to 30) in one save, in order. Same rules as `logPiece`. */
  logPieces(workoutExerciseId: Id, input: PieceInput, count: number): Promise<CardioPiece[]>;
  editPiece(workoutExerciseId: Id, pieceId: Id, changes: PieceEdit): Promise<CardioPiece>;
  /** The remaining pieces are renumbered; with none left, the `pieces` key is removed. */
  deletePiece(workoutExerciseId: Id, pieceId: Id): Promise<void>;
  /** Logs copies of the last `count` pieces (1 up to the number logged), in the same order. */
  repeatPieces(workoutExerciseId: Id, count: number): Promise<CardioPiece[]>;

  /**
   * Starts timing a piece. Only on a cardio exercise of a workout that is in progress, not paused
   * and has no other timer running (`ValidationError`). Emits `cardioTimer.started`.
   */
  startCardioTimer(workoutExerciseId: Id): Promise<void>;
  /**
   * Logs the running timer as a piece with `startedAt`. With `next`, the next timer starts at the
   * same moment. Emits `piece.logged`, then `cardioTimer.stopped`.
   */
  stopCardioTimer(
    workoutExerciseId: Id,
    extras: TimedPieceInput,
    opts?: { next?: boolean },
  ): Promise<CardioPiece>;
  /** Drops the running timer and logs nothing. Emits `cardioTimer.stopped`. */
  cancelCardioTimer(workoutExerciseId: Id): Promise<void>;

  /**
   * Starts a pause on a workout in progress (`WorkoutNotInProgress` if it is finished or already
   * paused). A running cardio timer is stopped and logged first. Emits `workout.paused`.
   */
  pauseWorkout(workoutId: Id): Promise<Workout>;
  /** Ends the open pause (`WorkoutNotInProgress` if the workout is not paused). Emits `workout.unpaused`. */
  unpauseWorkout(workoutId: Id): Promise<Workout>;

  /**
   * Puts a workout finished less than 12 hours ago back in progress. The time between Finish and
   * now is saved as a `reopened` pause. Refuses (`ActiveWorkoutExists`) while another workout is in
   * progress. Emits `workout.reopened`.
   */
  reopenWorkout(workoutId: Id): Promise<Workout>;

  renameWorkout(workoutId: Id, name: string): Promise<void>;
  /**
   * `finishedAt` defaults to now. It may not be before the workout started or after now
   * (`ValidationError`). The exercises are saved in the order they were done (by each one's
   * first logged set or piece); exercises with neither follow in planned order. A running cardio
   * timer is stopped and logged; with an earlier `finishedAt` it is cancelled instead.
   */
  finishWorkout(workoutId: Id, opts?: { finishedAt?: IsoDateTime }): Promise<Workout>;
  discardWorkout(workoutId: Id): Promise<void>;

  /**
   * Changes a finished workout's name, notes or start time. An empty `notes` clears them. A new
   * `startedAt` moves the finish time by the same amount (the duration stays) and recomputes
   * `localDate` in the workout's own time zone. It may not be in the future. A whole-number
   * `sessionEffort` from 0 to 10 rates the whole workout and stamps `sessionEffortAt` with the
   * clock's time (fix 18e); `null` removes both. Emits one `workout.edited`.
   */
  editWorkout(
    workoutId: Id,
    changes: {
      name?: string;
      notes?: string;
      startedAt?: IsoDateTime;
      sessionEffort?: number | null;
    },
  ): Promise<Workout>;
  /** Deletes a finished workout with its exercises and sets, then emits `workout.deleted`. */
  deleteWorkout(workoutId: Id): Promise<void>;

  /** Workout exercise override, then routine item override, then `core.defaultRestSeconds`. */
  effectiveRestSeconds(workoutExerciseId: Id): Promise<number>;
}

export interface WorkoutServiceDeps {
  repository: Pick<
    Repository,
    | 'transaction'
    | 'getExercise'
    | 'getRoutine'
    | 'getActiveWorkout'
    | 'listWorkouts'
    | 'getWorkout'
    | 'putWorkout'
    | 'deleteWorkout'
    | 'listWorkoutExercises'
    | 'putWorkoutExercise'
    | 'deleteWorkoutExercise'
    | 'listSets'
    | 'putSet'
    | 'deleteSet'
  >;
  settings: Pick<SettingsService, 'get'>;
  /** Asked to keep our data after the very first finished workout. Optional. */
  platform?: Pick<Platform, 'requestPersistentStorage'>;
  events: EventBus<CoreEvents>;
  clock: Clock;
  /** Used for the workout's time zone. Tests pass a fixed one. */
  timeZone?: () => string;
}

/** A finished workout can be resumed for this long after Finish. */
export const REOPEN_WITHIN_MS = 12 * 60 * 60 * 1000;

type Pending = { [K in keyof CoreEvents]: [K, CoreEvents[K]] }[keyof CoreEvents];

export function createWorkoutService(deps: WorkoutServiceDeps): WorkoutService {
  const { repository: repo, settings, events, clock } = deps;
  const timeZone = deps.timeZone ?? currentTimeZone;

  /**
   * Runs `fn` in one transaction and collects the events it wants to send.
   * The events go out only after the transaction has committed, in order.
   */
  const commit = async <T>(
    fn: (emit: <K extends keyof CoreEvents>(n: K, p: CoreEvents[K]) => void) => Promise<T>,
  ): Promise<T> => {
    const queued: Pending[] = [];
    const result = await repo.transaction(() =>
      fn((name, payload) => {
        queued.push([name, payload] as Pending);
      }),
    );
    for (const [name, payload] of queued) {
      await events.emit(name, payload as never);
    }
    return result;
  };

  /** After the first finished workout, ask the browser once to keep our data. Never fails the caller. */
  const askForPersistentStorage = async (): Promise<void> => {
    if (!deps.platform) return;
    try {
      const finished = await repo.listWorkouts({ status: 'finished' });
      if (finished.length === 1) await deps.platform.requestPersistentStorage();
    } catch {
      // Asking is a bonus; the workout is already saved.
    }
  };

  const requireWorkout = async (id: Id): Promise<Workout> => {
    const w = await repo.getWorkout(id);
    if (!w) throw new NotFoundError(`Workout ${id} not found`);
    return w;
  };

  /**
   * The repository has no lookup by workout exercise id, so look in the active workout first
   * (the common case), then scan finished workouts, newest first.
   */
  const requireWorkoutExercise = async (
    id: Id,
  ): Promise<{ we: WorkoutExercise; workout: Workout }> => {
    const active = await repo.getActiveWorkout();
    if (active) {
      const hit = (await repo.listWorkoutExercises(active.id)).find((x) => x.id === id);
      if (hit) return { we: hit, workout: active };
    }
    for (const workout of await repo.listWorkouts({ status: 'finished', order: 'newest' })) {
      const hit = (await repo.listWorkoutExercises(workout.id)).find((x) => x.id === id);
      if (hit) return { we: hit, workout };
    }
    throw new NotFoundError(`Workout exercise ${id} not found`);
  };

  type Emit = <K extends keyof CoreEvents>(name: K, payload: CoreEvents[K]) => void;

  /** Changing a finished workout stamps it and announces `workout.edited`. */
  const noteEdit = async (workout: Workout, emit: Emit): Promise<void> => {
    if (workout.status !== 'finished') return;
    await repo.putWorkout({ ...workout, updatedAt: nowIso(clock) });
    emit('workout.edited', { workoutId: workout.id });
  };

  const checkSetValues = (v: { weight?: number; reps?: number; rir?: number | null }): void => {
    if (v.weight !== undefined && !isValidWeight(v.weight)) {
      throw new ValidationError('Weight must be 0 to 2000');
    }
    if (v.reps !== undefined && !isValidReps(v.reps)) {
      throw new ValidationError('Reps must be a whole number from 0 to 999');
    }
    if (v.rir !== undefined && !isValidRir(v.rir)) {
      throw new ValidationError('RIR must be a whole number from 0 to 10, or empty');
    }
  };

  const checkKind = (kind: SetKind | undefined): void => {
    if (kind !== undefined && kind !== 'warmup' && kind !== 'working') {
      throw new ValidationError('Set kind must be warmup or working');
    }
  };

  /** Checks the fields that are given; `null` means "not recorded". */
  const checkPieceValues = (v: Partial<PieceInput>): void => {
    if (v.seconds !== undefined && !isValidPieceSeconds(v.seconds)) {
      throw new ValidationError('seconds must be a whole number from 1 to 86400');
    }
    if (v.distance !== undefined && v.distance !== null && !isValidDistance(v.distance)) {
      throw new ValidationError('distance must be 0 to 1000, or empty');
    }
    if (v.speed !== undefined && v.speed !== null && !isValidSpeed(v.speed)) {
      throw new ValidationError('speed must be 0 to 50, or empty');
    }
    if (v.incline !== undefined && v.incline !== null && !isValidIncline(v.incline)) {
      throw new ValidationError('incline must be -10 to 40, or empty');
    }
    if (v.level !== undefined && v.level !== null && !isValidLevel(v.level)) {
      throw new ValidationError('level must be 0 to 100, or empty');
    }
    if (v.effort !== undefined && v.effort !== null && !isValidEffort(v.effort)) {
      throw new ValidationError('effort must be a whole number from 0 to 10, or empty');
    }
  };

  const isCardio = async (exerciseId: Id): Promise<boolean> =>
    (await repo.getExercise(exerciseId))?.type === 'cardio';

  const sortedPieces = (we: WorkoutExercise): CardioPiece[] =>
    [...(we.pieces ?? [])].sort((a, b) => a.order - b.order);

  /** Starts the clock of a workout that hasn't started, at `at`. Call inside a transaction. */
  const beginIfNeeded = async (workout: Workout, at: IsoDateTime, emit: Emit): Promise<Workout> => {
    if (!workout.notStarted) return workout;
    const zone = timeZone();
    const next: Workout = {
      ...workout,
      startedAt: at,
      localDate: localDateOf(at, zone),
      timeZone: zone,
      updatedAt: at,
    };
    delete next.notStarted;
    await repo.putWorkout(next);
    emit('workout.begun', { workoutId: workout.id, at });
    return next;
  };

  /** Logging ends a pause, at the moment of logging. */
  const endPause = async (workout: Workout, at: IsoDateTime, emit: Emit): Promise<void> => {
    if (workout.status !== 'in_progress' || !isPaused(workout)) return;
    const pauses = workout.pauses.map((p) => (p.endedAt === null ? { ...p, endedAt: at } : p));
    await repo.putWorkout({ ...workout, pauses, updatedAt: at });
    emit('workout.unpaused', { workoutId: workout.id, at });
  };

  /** Checks a typed piece and finds the cardio exercise it goes on. Call inside a transaction. */
  const pieceTarget = async (
    workoutExerciseId: Id,
    input: PieceInput,
  ): Promise<{ we: WorkoutExercise; workout: Workout }> => {
    checkPieceValues(input);
    const target = await requireWorkoutExercise(workoutExerciseId);
    if (!(await isCardio(target.we.exerciseId))) {
      throw new ValidationError('Only cardio exercises log time');
    }
    return target;
  };

  /** Appends new pieces to a cardio exercise and announces each one. */
  const addPieces = async (
    we: WorkoutExercise,
    workout: Workout,
    inputs: readonly PieceInput[],
    emit: Emit,
  ): Promise<CardioPiece[]> => {
    const existing = sortedPieces(we);
    const at = nowIso(clock);
    const added = inputs.map((input, i): CardioPiece => ({
      id: newId(),
      order: existing.length + i,
      seconds: input.seconds,
      distance: input.distance,
      distanceUnit: 'mi',
      speed: input.speed,
      incline: input.incline,
      level: input.level,
      effort: input.effort,
      completedAt: at,
      createdAt: at,
      updatedAt: at,
    }));
    await beginIfNeeded(workout, at, emit);
    await repo.putWorkoutExercise({ ...we, pieces: [...existing, ...added] });
    await noteEdit(workout, emit);
    for (const piece of added) {
      emit('piece.logged', { workoutId: workout.id, workoutExerciseId: we.id, piece });
    }
    await endPause(workout, at, emit);
    return added;
  };

  /** Removes a running timer without logging anything. */
  const cancelTimer = async (
    we: WorkoutExercise,
    workout: Workout,
    at: IsoDateTime,
    emit: Emit,
  ): Promise<void> => {
    const next: WorkoutExercise = { ...we };
    delete next.timerStartedAt;
    await repo.putWorkoutExercise(next);
    emit('cardioTimer.stopped', {
      workoutId: workout.id,
      workoutExerciseId: we.id,
      at,
      next: false,
    });
  };

  /** Logs the running timer as a piece ending `at`; with `next`, the timer restarts there. */
  const stopTimer = async (
    we: WorkoutExercise,
    workout: Workout,
    extras: TimedPieceInput,
    at: IsoDateTime,
    next: boolean,
    emit: Emit,
  ): Promise<CardioPiece> => {
    const startedAt = we.timerStartedAt;
    if (startedAt === undefined) throw new ValidationError('No timer is running');
    const elapsed = Math.floor((Date.parse(at) - Date.parse(startedAt)) / 1000);
    const existing = sortedPieces(we);
    const piece: CardioPiece = {
      id: newId(),
      order: existing.length,
      seconds: Math.min(PIECE_SECONDS_MAX, Math.max(1, elapsed)),
      distance: extras.distance,
      distanceUnit: 'mi',
      speed: extras.speed,
      incline: extras.incline,
      level: extras.level,
      effort: extras.effort,
      startedAt,
      completedAt: at,
      createdAt: at,
      updatedAt: at,
    };
    const row: WorkoutExercise = { ...we, pieces: [...existing, piece] };
    if (next) row.timerStartedAt = at;
    else delete row.timerStartedAt;
    await repo.putWorkoutExercise(row);
    emit('piece.logged', { workoutId: workout.id, workoutExerciseId: we.id, piece });
    emit('cardioTimer.stopped', { workoutId: workout.id, workoutExerciseId: we.id, at, next });
    return piece;
  };

  /** The exercise of this workout with a timer running, if any. */
  const runningTimer = async (workoutId: Id): Promise<WorkoutExercise | undefined> =>
    (await repo.listWorkoutExercises(workoutId)).find((x) => x.timerStartedAt !== undefined);

  const effectiveRest = async (we: WorkoutExercise, workout: Workout): Promise<number> => {
    if (we.restSeconds !== undefined) return we.restSeconds;
    if (we.routineItemId !== null && workout.routineId !== null) {
      const routine = await repo.getRoutine(workout.routineId);
      const item = routine?.items.find((i) => i.id === we.routineItemId);
      if (item?.restSeconds !== undefined) return item.restSeconds;
    }
    return settings.get('defaultRestSeconds');
  };

  /** Rewrites `order` as 0, 1, 2... for the rows that need it. */
  const renumberExercises = async (rows: WorkoutExercise[]): Promise<void> => {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      if (row.order !== i) await repo.putWorkoutExercise({ ...row, order: i });
    }
  };

  return {
    async startWorkout(opts) {
      return commit(async (emit) => {
        if (await repo.getActiveWorkout()) throw new ActiveWorkoutExists();
        const routineId = opts?.routineId ?? null;
        const routine = routineId === null ? undefined : await repo.getRoutine(routineId);
        if (routineId !== null && !routine) {
          throw new NotFoundError(`Routine ${routineId} not found`);
        }
        const at = nowIso(clock);
        const zone = timeZone();
        const workout: Workout = {
          id: newId(),
          status: 'in_progress',
          routineId,
          startedAt: at,
          finishedAt: null,
          localDate: localDateOf(at, zone),
          timeZone: zone,
          pauses: [],
          notStarted: true,
          updatedAt: at,
        };
        if (routine) workout.name = routine.name;
        await repo.putWorkout(workout);
        if (routine) {
          const items = [...routine.items].sort((a, b) => a.order - b.order);
          for (let i = 0; i < items.length; i++) {
            const item = items[i]!;
            const row: WorkoutExercise = {
              id: newId(),
              workoutId: workout.id,
              exerciseId: item.exerciseId,
              order: i,
              routineItemId: item.id,
            };
            if (item.restSeconds !== undefined) row.restSeconds = item.restSeconds;
            await repo.putWorkoutExercise(row);
          }
        }
        emit('workout.started', { workoutId: workout.id, routineId, at });
        return workout;
      });
    },

    getActive: () => repo.getActiveWorkout(),

    beginWorkout(workoutId) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'in_progress') {
          throw new WorkoutNotInProgress('Only a workout in progress can be started');
        }
        if (!workout.notStarted) throw new ValidationError('This workout has already started');
        return beginIfNeeded(workout, nowIso(clock), emit);
      });
    },

    addExercise(workoutId, exerciseId, opts) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (!(await repo.getExercise(exerciseId))) {
          throw new NotFoundError(`Exercise ${exerciseId} not found`);
        }
        const rows = await repo.listWorkoutExercises(workoutId);
        let index = rows.length;
        if (opts?.afterWorkoutExerciseId !== undefined) {
          const after = rows.findIndex((r) => r.id === opts.afterWorkoutExerciseId);
          if (after === -1)
            throw new NotFoundError('The exercise to insert after is not in this workout');
          index = after + 1;
        }
        const added: WorkoutExercise = {
          id: newId(),
          workoutId,
          exerciseId,
          order: index,
          routineItemId: null,
        };
        rows.splice(index, 0, added);
        await renumberExercises(rows);
        await repo.putWorkoutExercise(added);
        await noteEdit(workout, emit);
        emit('workoutExercise.added', { workoutId, workoutExercise: added });
        return added;
      });
    },

    removeExercise(workoutExerciseId) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        await repo.deleteWorkoutExercise(we.id);
        const rest = (await repo.listWorkoutExercises(workout.id)).filter((r) => r.id !== we.id);
        await renumberExercises(rest);
        await noteEdit(workout, emit);
        emit('workoutExercise.removed', { workoutId: workout.id, workoutExerciseId: we.id });
      });
    },

    swapExercise(workoutExerciseId, newExerciseId) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        if ((await repo.listSets({ workoutExerciseId })).length > 0) throw new SwapNotAllowed();
        if ((we.pieces?.length ?? 0) > 0) {
          throw new SwapNotAllowed('Remove the logged time before swapping this exercise');
        }
        if (we.timerStartedAt !== undefined) {
          throw new SwapNotAllowed('Stop the timer before swapping this exercise');
        }
        if (!(await repo.getExercise(newExerciseId))) {
          throw new NotFoundError(`Exercise ${newExerciseId} not found`);
        }
        const swapped: WorkoutExercise = { ...we, exerciseId: newExerciseId };
        await repo.putWorkoutExercise(swapped);
        await noteEdit(workout, emit);
        emit('workoutExercise.swapped', {
          workoutId: workout.id,
          workoutExerciseId: we.id,
          fromExerciseId: we.exerciseId,
          toExerciseId: newExerciseId,
        });
        return swapped;
      });
    },

    moveExercise(workoutExerciseId, direction) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        const rows = await repo.listWorkoutExercises(workout.id);
        const from = rows.findIndex((r) => r.id === we.id);
        const to = direction === 'up' ? from - 1 : from + 1;
        if (to < 0 || to >= rows.length) return;
        const [moved] = rows.splice(from, 1);
        rows.splice(to, 0, moved!);
        await renumberExercises(rows);
        await noteEdit(workout, emit);
      });
    },

    setRestSeconds(workoutExerciseId, seconds) {
      return commit(async (emit) => {
        if (
          seconds !== undefined &&
          !(Number.isInteger(seconds) && seconds >= 0 && seconds <= 3600)
        ) {
          throw new ValidationError('Rest must be a whole number of seconds from 0 to 3600');
        }
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        const next: WorkoutExercise = { ...we };
        if (seconds === undefined) delete next.restSeconds;
        else next.restSeconds = seconds;
        await repo.putWorkoutExercise(next);
        await noteEdit(workout, emit);
      });
    },

    setExerciseNote(workoutExerciseId, note) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        const next: WorkoutExercise = { ...we };
        const text = note.trim();
        if (text === '') delete next.notes;
        else next.notes = text;
        await repo.putWorkoutExercise(next);
        await noteEdit(workout, emit);
      });
    },

    logSet(workoutExerciseId, input) {
      return commit(async (emit) => {
        checkSetValues(input);
        checkKind(input.kind);
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        if (await isCardio(we.exerciseId)) {
          throw new ValidationError('Cardio exercises log time, not sets');
        }
        const existing = await repo.listSets({ workoutExerciseId });
        const at = nowIso(clock);
        const set: WorkoutSet = {
          id: newId(),
          workoutId: workout.id,
          workoutExerciseId,
          exerciseId: we.exerciseId,
          order: existing.length,
          kind: input.kind,
          weight: input.weight,
          weightUnit: await settings.get('weightUnit'),
          reps: input.reps,
          rir: input.rir,
          completedAt: at,
          createdAt: at,
          updatedAt: at,
        };
        await beginIfNeeded(workout, at, emit);
        await repo.putSet(set);
        await noteEdit(workout, emit);
        emit('set.logged', { set, restSeconds: await effectiveRest(we, workout) });
        await endPause(workout, at, emit);
        return set;
      });
    },

    editSet(workoutExerciseId, setId, changes) {
      return commit(async (emit) => {
        checkSetValues(changes);
        checkKind(changes.kind);
        if (changes.completedAt !== undefined && Number.isNaN(Date.parse(changes.completedAt))) {
          throw new ValidationError('completedAt must be a valid date and time');
        }
        const { workout } = await requireWorkoutExercise(workoutExerciseId);
        const before = (await repo.listSets({ workoutExerciseId })).find((s) => s.id === setId);
        if (!before) throw new NotFoundError(`Set ${setId} not found`);
        const after: WorkoutSet = { ...before, updatedAt: nowIso(clock) };
        if (changes.weight !== undefined) after.weight = changes.weight;
        if (changes.reps !== undefined) after.reps = changes.reps;
        if (changes.rir !== undefined) after.rir = changes.rir;
        if (changes.kind !== undefined) after.kind = changes.kind;
        if (changes.completedAt !== undefined) after.completedAt = changes.completedAt;
        if (changes.notes !== undefined) {
          if (changes.notes.trim() === '') delete after.notes;
          else after.notes = changes.notes.trim();
        }
        await repo.putSet(after);
        await noteEdit(workout, emit);
        emit('set.edited', { before, after });
        return after;
      });
    },

    deleteSet(workoutExerciseId, setId) {
      return commit(async (emit) => {
        const { workout } = await requireWorkoutExercise(workoutExerciseId);
        const sets = await repo.listSets({ workoutExerciseId });
        const target = sets.find((s) => s.id === setId);
        if (!target) throw new NotFoundError(`Set ${setId} not found`);
        await repo.deleteSet(setId);
        // Renumber by their current position, keeping the order they were in.
        const rest = sets.filter((s) => s.id !== setId).sort((a, b) => a.order - b.order);
        for (let i = 0; i < rest.length; i++) {
          const row = rest[i]!;
          if (row.order !== i) await repo.putSet({ ...row, order: i });
        }
        await noteEdit(workout, emit);
        emit('set.deleted', { set: target });
      });
    },

    logPiece(workoutExerciseId, input) {
      return commit(async (emit) => {
        const { we, workout } = await pieceTarget(workoutExerciseId, input);
        const [piece] = await addPieces(we, workout, [input], emit);
        return piece!;
      });
    },

    logPieces(workoutExerciseId, input, count) {
      return commit(async (emit) => {
        if (!Number.isInteger(count) || count < 1 || count > 30) {
          throw new ValidationError('count must be a whole number from 1 to 30');
        }
        const { we, workout } = await pieceTarget(workoutExerciseId, input);
        return addPieces(we, workout, new Array<PieceInput>(count).fill(input), emit);
      });
    },

    editPiece(workoutExerciseId, pieceId, changes) {
      return commit(async (emit) => {
        checkPieceValues(changes);
        if (changes.completedAt !== undefined && Number.isNaN(Date.parse(changes.completedAt))) {
          throw new ValidationError('completedAt must be a valid date and time');
        }
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        const pieces = sortedPieces(we);
        const index = pieces.findIndex((p) => p.id === pieceId);
        const before = pieces[index];
        if (!before) throw new NotFoundError(`Piece ${pieceId} not found`);
        const after: CardioPiece = { ...before, updatedAt: nowIso(clock) };
        if (changes.seconds !== undefined) after.seconds = changes.seconds;
        if (changes.distance !== undefined) after.distance = changes.distance;
        if (changes.speed !== undefined) after.speed = changes.speed;
        if (changes.incline !== undefined) after.incline = changes.incline;
        if (changes.level !== undefined) after.level = changes.level;
        if (changes.effort !== undefined) after.effort = changes.effort;
        if (changes.completedAt !== undefined) after.completedAt = changes.completedAt;
        // A timed piece whose time was changed is no longer timed exactly.
        if (
          after.seconds !== before.seconds ||
          Date.parse(after.completedAt) !== Date.parse(before.completedAt)
        ) {
          delete after.startedAt;
        }
        pieces[index] = after;
        await repo.putWorkoutExercise({ ...we, pieces });
        await noteEdit(workout, emit);
        emit('piece.edited', { workoutId: workout.id, workoutExerciseId, before, after });
        return after;
      });
    },

    deletePiece(workoutExerciseId, pieceId) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        const pieces = sortedPieces(we);
        const target = pieces.find((p) => p.id === pieceId);
        if (!target) throw new NotFoundError(`Piece ${pieceId} not found`);
        const rest = pieces.filter((p) => p.id !== pieceId).map((p, order) => ({ ...p, order }));
        const next: WorkoutExercise = { ...we, pieces: rest };
        if (rest.length === 0) delete next.pieces;
        await repo.putWorkoutExercise(next);
        await noteEdit(workout, emit);
        emit('piece.deleted', { workoutId: workout.id, workoutExerciseId, piece: target });
      });
    },

    repeatPieces(workoutExerciseId, count) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        const pieces = sortedPieces(we);
        if (!Number.isInteger(count) || count < 1 || count > pieces.length) {
          throw new ValidationError('count must be from 1 to the number of pieces logged');
        }
        return addPieces(we, workout, pieces.slice(-count), emit);
      });
    },

    startCardioTimer(workoutExerciseId) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        if (!(await isCardio(we.exerciseId))) {
          throw new ValidationError('Only cardio exercises have a timer');
        }
        if (workout.status !== 'in_progress') {
          throw new ValidationError('A timer only runs in a workout in progress');
        }
        if (isPaused(workout)) throw new ValidationError('Resume the workout to start the timer');
        if (await runningTimer(workout.id)) {
          throw new ValidationError('A timer is already running in this workout');
        }
        const at = nowIso(clock);
        await beginIfNeeded(workout, at, emit);
        await repo.putWorkoutExercise({ ...we, timerStartedAt: at });
        emit('cardioTimer.started', { workoutId: workout.id, workoutExerciseId, at });
      });
    },

    stopCardioTimer(workoutExerciseId, extras, opts) {
      return commit(async (emit) => {
        checkPieceValues(extras);
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        return stopTimer(we, workout, extras, nowIso(clock), opts?.next ?? false, emit);
      });
    },

    cancelCardioTimer(workoutExerciseId) {
      return commit(async (emit) => {
        const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
        if (we.timerStartedAt === undefined) throw new ValidationError('No timer is running');
        await cancelTimer(we, workout, nowIso(clock), emit);
      });
    },

    renameWorkout(workoutId, name) {
      return commit(async (emit) => {
        const clean = normalizeName(name);
        if (clean === null) throw new ValidationError('Name must be 1 to 80 characters');
        const workout = await requireWorkout(workoutId);
        const next: Workout = { ...workout, name: clean, updatedAt: nowIso(clock) };
        await repo.putWorkout(next);
        if (workout.status === 'finished') emit('workout.edited', { workoutId });
      });
    },

    async finishWorkout(workoutId, opts) {
      const finished = await commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'in_progress') {
          throw new WorkoutNotInProgress('This workout is already finished');
        }
        if (workout.notStarted) {
          throw new ValidationError('Start the workout before finishing it');
        }
        const now = nowIso(clock);
        const at = opts?.finishedAt ?? now;
        if (opts?.finishedAt !== undefined) {
          const t = Date.parse(at);
          if (Number.isNaN(t)) throw new ValidationError('That finish time is not a valid time');
          if (t < Date.parse(workout.startedAt)) {
            throw new ValidationError('A workout cannot finish before it started');
          }
          if (t > Date.parse(now)) {
            throw new ValidationError('A workout cannot finish in the future');
          }
        }
        // Before reading the rows to renumber, so they hold the timer's piece.
        const timing = await runningTimer(workoutId);
        if (timing) {
          // An earlier finish time means the timer was forgotten: don't log hours of it.
          if (Date.parse(at) < Date.parse(now)) await cancelTimer(timing, workout, now, emit);
          else await stopTimer(timing, workout, NO_EXTRAS, at, false, emit);
        }
        const rows = await repo.listWorkoutExercises(workoutId);
        const sets = await repo.listSets({ workoutId });
        await renumberExercises(actualOrder(rows, sets));
        const next: Workout = {
          ...workout,
          status: 'finished',
          finishedAt: at,
          pauses: clampPauses(workout.pauses, at),
          updatedAt: now,
        };
        await repo.putWorkout(next);
        emit('workout.finished', { workoutId, at });
        return next;
      });
      await askForPersistentStorage();
      return finished;
    },

    pauseWorkout(workoutId) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'in_progress') {
          throw new WorkoutNotInProgress('Only a workout in progress can be paused');
        }
        if (isPaused(workout)) throw new WorkoutNotInProgress('This workout is already paused');
        if (workout.notStarted) throw new ValidationError('Start the workout before pausing it');
        const at = nowIso(clock);
        const timing = await runningTimer(workoutId);
        if (timing) await stopTimer(timing, workout, NO_EXTRAS, at, false, emit);
        const next: Workout = {
          ...workout,
          pauses: [...workout.pauses, { startedAt: at, endedAt: null, reason: 'paused' }],
          updatedAt: at,
        };
        await repo.putWorkout(next);
        emit('workout.paused', { workoutId, at });
        return next;
      });
    },

    unpauseWorkout(workoutId) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'in_progress' || !isPaused(workout)) {
          throw new WorkoutNotInProgress('This workout is not paused');
        }
        const at = nowIso(clock);
        const next: Workout = {
          ...workout,
          pauses: workout.pauses.map((p) => (p.endedAt === null ? { ...p, endedAt: at } : p)),
          updatedAt: at,
        };
        await repo.putWorkout(next);
        emit('workout.unpaused', { workoutId, at });
        return next;
      });
    },

    reopenWorkout(workoutId) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'finished' || workout.finishedAt === null) {
          throw new ValidationError('Only a finished workout can be resumed');
        }
        const at = nowIso(clock);
        if (Date.parse(at) - Date.parse(workout.finishedAt) >= REOPEN_WITHIN_MS) {
          throw new ValidationError('A workout can be resumed within 12 hours of finishing');
        }
        const active = await repo.getActiveWorkout();
        if (active && active.id !== workout.id) throw new ActiveWorkoutExists();
        const next: Workout = {
          ...workout,
          status: 'in_progress',
          finishedAt: null,
          pauses: [
            ...workout.pauses,
            { startedAt: workout.finishedAt, endedAt: at, reason: 'reopened' },
          ],
          updatedAt: at,
        };
        await repo.putWorkout(next);
        emit('workout.reopened', { workoutId, at });
        return next;
      });
    },

    discardWorkout(workoutId) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'in_progress') {
          throw new WorkoutNotInProgress('Only a workout in progress can be discarded');
        }
        await repo.deleteWorkout(workoutId);
        emit('workout.discarded', { workoutId });
      });
    },

    editWorkout(workoutId, changes) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.notStarted) {
          throw new ValidationError('Start the workout before editing it');
        }
        if (workout.status !== 'finished') {
          throw new ValidationError('Only a finished workout can be edited here');
        }
        const next: Workout = { ...workout, updatedAt: nowIso(clock) };
        if (changes.name !== undefined) {
          const clean = normalizeName(changes.name);
          if (clean === null) throw new ValidationError('Name must be 1 to 80 characters');
          next.name = clean;
        }
        if (changes.notes !== undefined) {
          if (changes.notes.trim() === '') delete next.notes;
          else next.notes = changes.notes.trim();
        }
        if (changes.startedAt !== undefined) {
          const t = Date.parse(changes.startedAt);
          if (Number.isNaN(t)) throw new ValidationError('That start time is not a valid time');
          if (t > Date.parse(nowIso(clock))) {
            throw new ValidationError('A workout cannot start in the future');
          }
          const startedAt = new Date(t).toISOString();
          if (workout.finishedAt !== null) {
            const shift = t - Date.parse(workout.startedAt);
            next.finishedAt = new Date(Date.parse(workout.finishedAt) + shift).toISOString();
          }
          const shiftMs = t - Date.parse(workout.startedAt);
          next.pauses = workout.pauses.map((p) => ({
            ...p,
            startedAt: new Date(Date.parse(p.startedAt) + shiftMs).toISOString(),
            endedAt:
              p.endedAt === null ? null : new Date(Date.parse(p.endedAt) + shiftMs).toISOString(),
          }));
          next.startedAt = startedAt;
          next.localDate = localDateOf(startedAt, workout.timeZone);
        }
        if (changes.sessionEffort === null) {
          delete next.sessionEffort;
          delete next.sessionEffortAt;
        } else if (changes.sessionEffort !== undefined) {
          const n = changes.sessionEffort;
          if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 10) {
            throw new ValidationError('Effort must be a whole number from 0 to 10');
          }
          next.sessionEffort = n;
          next.sessionEffortAt = nowIso(clock);
        }
        await repo.putWorkout(next);
        emit('workout.edited', { workoutId });
        return next;
      });
    },

    deleteWorkout(workoutId) {
      return commit(async (emit) => {
        const workout = await requireWorkout(workoutId);
        if (workout.status !== 'finished') {
          throw new ValidationError('Use Discard for a workout that is still in progress');
        }
        await repo.deleteWorkout(workoutId);
        emit('workout.deleted', { workoutId });
      });
    },

    async effectiveRestSeconds(workoutExerciseId) {
      const { we, workout } = await requireWorkoutExercise(workoutExerciseId);
      return effectiveRest(we, workout);
    },
  };
}

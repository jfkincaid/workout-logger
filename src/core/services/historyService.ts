import type { Repository } from '../../storage/repository';
import { activeMs } from '../model/pauses';
import { convertWeight } from '../model/units';
import type {
  CardioPiece,
  Exercise,
  Id,
  LocalDate,
  SetKind,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  WeightUnit,
} from '../model/types';

// These shapes match `HistoryQuery` in src/plugin-api (docs section 5.1). The core may not import
// the plugin API, so they are written out here; TypeScript checks that the two stay compatible
// wherever the plugin host hands this service to a plugin.

/** All sets and cardio pieces of one exercise in one finished workout (docs section 5.1). */
export interface ExercisePerformance {
  workoutId: Id;
  localDate: LocalDate;
  sets: ReadonlyArray<Readonly<WorkoutSet>>;
  /** Cardio pieces by order; [] for strength. */
  pieces: ReadonlyArray<Readonly<CardioPiece>>;
}

export interface WorkoutSummary {
  workout: Readonly<Workout>;
  exerciseCount: number;
  workingSetCount: number;
  warmupSetCount: number;
  /** Total time of every cardio piece; 0 when there are none. */
  cardioSeconds: number;
  /** Null while in progress. */
  durationSeconds: number | null;
}

export interface WorkoutDetail {
  workout: Readonly<Workout>;
  exercises: ReadonlyArray<{
    workoutExercise: Readonly<WorkoutExercise>;
    /** Archived exercises are still returned. */
    exercise: Readonly<Exercise>;
    sets: ReadonlyArray<Readonly<WorkoutSet>>;
  }>;
}

export interface SetWithContext {
  set: Readonly<WorkoutSet>;
  workout: Readonly<Workout>;
}

export interface PieceWithContext {
  piece: Readonly<CardioPiece>;
  workoutExerciseId: Id;
  workout: Readonly<Workout>;
}

export interface DaySummary {
  localDate: LocalDate;
  workoutIds: Id[];
  workingSetCount: number;
}

export interface HistoryService {
  /** Newest first by default. In-progress workouts are left out unless `includeInProgress`. */
  listWorkouts(opts?: {
    from?: LocalDate;
    to?: LocalDate;
    includeInProgress?: boolean;
    limit?: number;
    offset?: number;
    order?: 'newest' | 'oldest';
  }): Promise<WorkoutSummary[]>;
  getWorkout(workoutId: Id): Promise<WorkoutDetail | null>;
  /**
   * Sets of one exercise from finished workouts, newest first. `from` and `to` are inclusive
   * and compare the workout's local date.
   */
  setsForExercise(
    exerciseId: Id,
    opts?: { from?: LocalDate; to?: LocalDate; kind?: SetKind | 'all'; limit?: number },
  ): Promise<SetWithContext[]>;
  /**
   * The most recent finished workout, other than `beforeWorkoutId` and anything that started
   * after it, that has sets or cardio pieces of this exercise. Null when there is none.
   */
  lastPerformance(
    exerciseId: Id,
    opts?: { beforeWorkoutId?: Id },
  ): Promise<ExercisePerformance | null>;
  /**
   * Cardio pieces of one exercise from finished workouts, newest first. `from` and `to` are
   * inclusive and compare the workout's local date.
   */
  piecesForExercise(
    exerciseId: Id,
    opts?: { from?: LocalDate; to?: LocalDate; limit?: number },
  ): Promise<PieceWithContext[]>;
  /** Finished workouts grouped by local date, oldest day first. `from` and `to` are inclusive. */
  workoutDays(from: LocalDate, to: LocalDate): Promise<DaySummary[]>;
  listExercises(opts?: { includeArchived?: boolean }): Promise<ReadonlyArray<Readonly<Exercise>>>;
  getExercise(exerciseId: Id): Promise<Readonly<Exercise> | null>;
  /** Converts for display; never changes stored data. */
  convertWeight(value: number, from: WeightUnit, to: WeightUnit): number;
}

export interface HistoryServiceDeps {
  repository: Pick<
    Repository,
    | 'getWorkout'
    | 'listWorkouts'
    | 'listSets'
    | 'listWorkoutExercises'
    | 'getExercise'
    | 'listExercises'
  >;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

/** Every result is a copy, so a caller can never change stored data; frozen in development. */
function handOut<T>(value: T): T {
  const copy = structuredClone(value);
  return import.meta.env.DEV ? deepFreeze(copy) : copy;
}

const inRange = (date: LocalDate, from?: LocalDate, to?: LocalDate): boolean =>
  (from === undefined || date >= from) && (to === undefined || date <= to);

export function createHistoryService(deps: HistoryServiceDeps): HistoryService {
  const { repository } = deps;

  /** The repository's own filters are not relied on: results are filtered here as well. */
  async function setsOf(workoutId: Id, exerciseId?: Id): Promise<WorkoutSet[]> {
    const query = exerciseId === undefined ? { workoutId } : { workoutId, exerciseId };
    return (await repository.listSets(query))
      .filter(
        (s) =>
          s.workoutId === workoutId && (exerciseId === undefined || s.exerciseId === exerciseId),
      )
      .sort((a, b) => a.order - b.order);
  }

  /** The workout's rows for one exercise, in workout order, with each one's pieces by order. */
  async function piecesOf(
    workoutId: Id,
    exerciseId: Id,
  ): Promise<{ workoutExerciseId: Id; piece: CardioPiece }[]> {
    return (await repository.listWorkoutExercises(workoutId))
      .filter((we) => we.workoutId === workoutId && we.exerciseId === exerciseId)
      .sort((a, b) => a.order - b.order)
      .flatMap((we) =>
        [...(we.pieces ?? [])]
          .sort((a, b) => a.order - b.order)
          .map((piece) => ({ workoutExerciseId: we.id, piece })),
      );
  }

  async function workoutsInRange(
    from: LocalDate | undefined,
    to: LocalDate | undefined,
    includeInProgress: boolean,
  ): Promise<Workout[]> {
    return (await repository.listWorkouts())
      .filter((w) => includeInProgress || w.status === 'finished')
      .filter((w) => inRange(w.localDate, from, to));
  }

  return {
    async listWorkouts(opts) {
      const newest = (opts?.order ?? 'newest') === 'newest';
      const workouts = (
        await workoutsInRange(opts?.from, opts?.to, opts?.includeInProgress ?? false)
      ).sort((a, b) => (newest ? 1 : -1) * b.startedAt.localeCompare(a.startedAt));
      const offset = opts?.offset ?? 0;
      const page = workouts.slice(
        offset,
        opts?.limit === undefined ? undefined : offset + opts.limit,
      );
      const summaries: WorkoutSummary[] = [];
      for (const workout of page) {
        const sets = await setsOf(workout.id);
        const exercises = (await repository.listWorkoutExercises(workout.id)).filter(
          (we) => we.workoutId === workout.id,
        );
        summaries.push({
          workout,
          exerciseCount: exercises.length,
          cardioSeconds: exercises
            .flatMap((we) => we.pieces ?? [])
            .reduce((total, piece) => total + piece.seconds, 0),
          workingSetCount: sets.filter((s) => s.kind === 'working').length,
          warmupSetCount: sets.filter((s) => s.kind === 'warmup').length,
          durationSeconds:
            workout.status === 'finished' && workout.finishedAt
              ? Math.round(activeMs(workout, Date.parse(workout.finishedAt)) / 1000)
              : null,
        });
      }
      return handOut(summaries);
    },

    async getWorkout(workoutId) {
      const workout = await repository.getWorkout(workoutId);
      if (!workout) return null;
      const sets = await setsOf(workoutId);
      const exercises: WorkoutDetail['exercises'][number][] = [];
      for (const workoutExercise of await repository.listWorkoutExercises(workoutId)) {
        if (workoutExercise.workoutId !== workoutId) continue;
        const exercise = await repository.getExercise(workoutExercise.exerciseId);
        if (!exercise) continue;
        exercises.push({
          workoutExercise,
          exercise,
          sets: sets.filter((s) => s.workoutExerciseId === workoutExercise.id),
        });
      }
      return handOut({ workout, exercises });
    },

    async setsForExercise(exerciseId, opts) {
      const kind = opts?.kind ?? 'all';
      const found: SetWithContext[] = [];
      for (const workout of await workoutsInRange(opts?.from, opts?.to, false)) {
        for (const set of await setsOf(workout.id, exerciseId)) {
          if (kind === 'all' || set.kind === kind) found.push({ set, workout });
        }
      }
      found.sort(
        (a, b) => b.set.completedAt.localeCompare(a.set.completedAt) || b.set.order - a.set.order,
      );
      return handOut(opts?.limit === undefined ? found : found.slice(0, opts.limit));
    },

    async lastPerformance(exerciseId, opts) {
      const current = opts?.beforeWorkoutId
        ? await repository.getWorkout(opts.beforeWorkoutId)
        : undefined;
      const finished = (await repository.listWorkouts({ status: 'finished' }))
        .filter((w) => w.id !== opts?.beforeWorkoutId)
        .filter((w) => !current || w.startedAt < current.startedAt)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

      for (const workout of finished) {
        const sets = (await repository.listSets({ workoutId: workout.id, exerciseId }))
          .filter((s) => s.workoutId === workout.id && s.exerciseId === exerciseId)
          .sort((a, b) => a.order - b.order);
        const pieces = (await piecesOf(workout.id, exerciseId)).map((p) => p.piece);
        if (sets.length > 0 || pieces.length > 0) {
          return handOut({ workoutId: workout.id, localDate: workout.localDate, sets, pieces });
        }
      }
      return null;
    },

    async piecesForExercise(exerciseId, opts) {
      const found: PieceWithContext[] = [];
      for (const workout of await workoutsInRange(opts?.from, opts?.to, false)) {
        for (const hit of await piecesOf(workout.id, exerciseId)) found.push({ ...hit, workout });
      }
      found.sort(
        (a, b) =>
          b.piece.completedAt.localeCompare(a.piece.completedAt) || b.piece.order - a.piece.order,
      );
      return handOut(opts?.limit === undefined ? found : found.slice(0, opts.limit));
    },

    async workoutDays(from, to) {
      const days = new Map<LocalDate, DaySummary>();
      const workouts = (await workoutsInRange(from, to, false)).sort((a, b) =>
        a.startedAt.localeCompare(b.startedAt),
      );
      for (const workout of workouts) {
        const day = days.get(workout.localDate) ?? {
          localDate: workout.localDate,
          workoutIds: [],
          workingSetCount: 0,
        };
        day.workoutIds.push(workout.id);
        day.workingSetCount += (await setsOf(workout.id)).filter(
          (s) => s.kind === 'working',
        ).length;
        days.set(workout.localDate, day);
      }
      return handOut([...days.values()].sort((a, b) => a.localDate.localeCompare(b.localDate)));
    },

    async listExercises(opts) {
      return handOut(await repository.listExercises(opts));
    },

    async getExercise(exerciseId) {
      const exercise = await repository.getExercise(exerciseId);
      return exercise ? handOut(exercise) : null;
    },

    convertWeight,
  };
}

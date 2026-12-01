import type { Repository } from '../../storage/repository';
import type { Id, LocalDate, WorkoutSet } from '../model/types';

/** All sets of one exercise in one finished workout (docs section 5.1). */
export interface ExercisePerformance {
  workoutId: Id;
  localDate: LocalDate;
  sets: ReadonlyArray<Readonly<WorkoutSet>>;
}

export interface HistoryService {
  /**
   * The most recent finished workout, other than `beforeWorkoutId` and anything that started
   * after it, that has sets of this exercise. Null when there is none.
   */
  lastPerformance(
    exerciseId: Id,
    opts?: { beforeWorkoutId?: Id },
  ): Promise<ExercisePerformance | null>;
}

export interface HistoryServiceDeps {
  repository: Pick<Repository, 'getWorkout' | 'listWorkouts' | 'listSets'>;
}

export function createHistoryService(deps: HistoryServiceDeps): HistoryService {
  const { repository } = deps;

  return {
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
        if (sets.length > 0) {
          return { workoutId: workout.id, localDate: workout.localDate, sets };
        }
      }
      return null;
    },
  };
}

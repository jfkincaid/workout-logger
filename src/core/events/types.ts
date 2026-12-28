import type { CardioPiece, Id, IsoDateTime, WorkoutExercise, WorkoutSet } from '../model/types';

export type Disposer = () => void;

export interface CoreEvents {
  'workout.started': { workoutId: Id; routineId: Id | null; at: IsoDateTime };
  'workout.begun': { workoutId: Id; at: IsoDateTime }; // the clock started (fix 18h)
  'workout.finished': { workoutId: Id; at: IsoDateTime };
  'workout.reopened': { workoutId: Id; at: IsoDateTime };
  'workout.paused': { workoutId: Id; at: IsoDateTime };
  'workout.unpaused': { workoutId: Id; at: IsoDateTime };
  'workout.discarded': { workoutId: Id };
  'workout.edited': { workoutId: Id }; // any change to a finished workout
  'workout.deleted': { workoutId: Id };
  'workoutExercise.added': {
    workoutId: Id;
    workoutExercise: Readonly<WorkoutExercise>;
  };
  'workoutExercise.removed': { workoutId: Id; workoutExerciseId: Id };
  'workoutExercise.swapped': {
    workoutId: Id;
    workoutExerciseId: Id;
    fromExerciseId: Id;
    toExerciseId: Id;
  };
  'set.logged': { set: Readonly<WorkoutSet>; restSeconds: number }; // restSeconds = effective rest for that exercise
  'set.edited': { before: Readonly<WorkoutSet>; after: Readonly<WorkoutSet> };
  'set.deleted': { set: Readonly<WorkoutSet> };
  // Cardio pieces. Kept apart from `set.*`, so logging an interval never starts a rest.
  'piece.logged': { workoutId: Id; workoutExerciseId: Id; piece: Readonly<CardioPiece> };
  'piece.edited': {
    workoutId: Id;
    workoutExerciseId: Id;
    before: Readonly<CardioPiece>;
    after: Readonly<CardioPiece>;
  };
  'piece.deleted': { workoutId: Id; workoutExerciseId: Id; piece: Readonly<CardioPiece> };
  'cardioTimer.started': { workoutId: Id; workoutExerciseId: Id; at: IsoDateTime };
  // `next`: stopped by Next, so a new timer started at the same moment.
  'cardioTimer.stopped': { workoutId: Id; workoutExerciseId: Id; at: IsoDateTime; next: boolean };
  'exercise.changed': { exerciseId: Id }; // created, edited, archived, unarchived
  'routine.changed': { routineId: Id };
  'data.restored': { at: IsoDateTime }; // everything was replaced; reload any cached state
  'app.visible': { at: IsoDateTime };
  'app.hidden': { at: IsoDateTime };
}

export type CoreEventName = keyof CoreEvents;

export type EventHandler<P> = (payload: P) => void | Promise<void>;

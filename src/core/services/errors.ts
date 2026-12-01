/** Errors the services throw. Screens can check `error.name` or use `instanceof`. */
export class ValidationError extends Error {
  override name = 'ValidationError';
}

export class NotFoundError extends Error {
  override name = 'NotFoundError';
}

/** A workout is already in progress, so another cannot start. */
export class ActiveWorkoutExists extends Error {
  override name = 'ActiveWorkoutExists';
  constructor(message = 'A workout is already in progress') {
    super(message);
  }
}

/** The change only makes sense for a workout that is still in progress. */
export class WorkoutNotInProgress extends Error {
  override name = 'WorkoutNotInProgress';
}

/** An exercise with logged sets cannot be swapped for another. */
export class SwapNotAllowed extends Error {
  override name = 'SwapNotAllowed';
  constructor(message = 'Remove the sets before swapping this exercise') {
    super(message);
  }
}

/** Built-in exercises can be archived but not renamed or edited. */
export class BuiltinExerciseLocked extends Error {
  override name = 'BuiltinExerciseLocked';
}

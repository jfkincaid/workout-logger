import type { JSX } from 'preact';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { Slot } from './SlotStub';

export interface ExerciseCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
}

/** One exercise in the active workout. Set entry arrives in task 16. */
export function ExerciseCard({ item, exercise }: ExerciseCardProps): JSX.Element {
  return (
    <section class="card" aria-label={exercise?.name ?? 'Exercise'} data-id={item.id}>
      <h3>{exercise?.name ?? 'Unknown exercise'}</h3>
      <Slot name="exercise.card" />
    </section>
  );
}

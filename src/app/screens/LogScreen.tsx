import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Exercise, Workout, WorkoutExercise } from '../../core/model/types';
import { Button, showToast } from '../../ui';
import { ExerciseCard } from '../components/ExerciseCard';
import { ExercisePicker } from '../components/ExercisePicker';
import { Slot } from '../components/SlotStub';
import { WorkoutHeader } from '../components/WorkoutHeader';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';

interface ActiveData {
  workout: Workout | undefined;
  items: WorkoutExercise[];
  exercises: Map<string, Exercise>;
}

export function LogScreen(): JSX.Element {
  const core = useCore();
  const [picking, setPicking] = useState(false);
  // Renaming an in-progress workout sends no event, so bump this to reload.
  const [version, setVersion] = useState(0);

  const { data, loading, error } = useQuery<ActiveData>(
    async () => {
      const workout = await core.workouts.getActive();
      if (!workout) return { workout, items: [], exercises: new Map() };
      const items = (await core.repository.listWorkoutExercises(workout.id)).sort(
        (a, b) => a.order - b.order,
      );
      const exercises = new Map<string, Exercise>();
      for (const item of items) {
        const found = await core.repository.getExercise(item.exerciseId);
        if (found) exercises.set(item.exerciseId, found);
      }
      return { workout, items, exercises };
    },
    [version],
    {
      events: [
        'workout.started',
        'workout.finished',
        'workout.discarded',
        'workoutExercise.added',
        'workoutExercise.removed',
        'workoutExercise.swapped',
        'data.restored',
      ],
    },
  );

  const run = (action: () => Promise<unknown>): void => {
    action().catch((e: unknown) =>
      showToast(e instanceof Error ? e.message : 'Something went wrong'),
    );
  };

  if (error && !data) return <p role="alert">Could not load the workout.</p>;
  if (!data) return <section>{loading ? <p>Loading…</p> : null}</section>;

  const { workout } = data;
  if (!workout) {
    return (
      <section>
        <h2>Log</h2>
        <Button variant="primary" onClick={() => run(() => core.workouts.startWorkout())}>
          Start empty workout
        </Button>
        <Slot name="home.banner" />
      </section>
    );
  }

  return (
    <section>
      <WorkoutHeader
        workout={workout}
        onRename={(name) =>
          run(async () => {
            await core.workouts.renameWorkout(workout.id, name);
            setVersion((v) => v + 1);
          })
        }
      />
      {data.items.map((item) => (
        <ExerciseCard
          key={item.id}
          item={item}
          exercise={data.exercises.get(item.exerciseId)}
          onChanged={() => setVersion((v) => v + 1)}
        />
      ))}
      <Button onClick={() => setPicking(true)}>Add exercise</Button>
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(exercise) => run(() => core.workouts.addExercise(workout.id, exercise.id))}
      />
    </section>
  );
}

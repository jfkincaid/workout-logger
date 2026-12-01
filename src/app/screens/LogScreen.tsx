import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Exercise, Workout, WorkoutExercise, WorkoutSet } from '../../core/model/types';
import { Button, confirm, showToast } from '../../ui';
import { ExerciseCard } from '../components/ExerciseCard';
import { ExercisePicker } from '../components/ExercisePicker';
import { Slot } from '../components/SlotStub';
import { StaleWorkoutDialog } from '../components/StaleWorkoutDialog';
import { WorkoutHeader } from '../components/WorkoutHeader';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';

interface ActiveData {
  workout: Workout | undefined;
  items: WorkoutExercise[];
  exercises: Map<string, Exercise>;
}

const STALE_AFTER_MS = 12 * 60 * 60 * 1000;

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

  // Set once the owner answers the 12-hour question, so it isn't asked again.
  const [staleAnswered, setStaleAnswered] = useState(false);

  const run = (action: () => Promise<unknown>): void => {
    action().catch((e: unknown) =>
      showToast(e instanceof Error ? e.message : 'Something went wrong'),
    );
  };

  if (error && !data) return <p role="alert">Could not load the workout.</p>;
  if (!data) return <section>{loading ? <p>Loading…</p> : null}</section>;

  const { workout } = data;

  const countSets = async (workoutId: string): Promise<WorkoutSet[]> =>
    core.repository.listSets({ workoutId });

  const finish = async (w: Workout): Promise<void> => {
    const sets = await countSets(w.id);
    if (sets.length === 0) {
      const ok = await confirm({
        title: 'Discard empty workout?',
        message: 'This workout has no sets, so there is nothing to save.',
        confirmLabel: 'Discard empty workout',
        destructive: true,
      });
      if (ok) await core.workouts.discardWorkout(w.id);
      return;
    }
    const ok = await confirm({
      title: 'Finish workout?',
      message: 'It will be saved to your history.',
      confirmLabel: 'Finish',
    });
    if (!ok) return;
    await core.workouts.finishWorkout(w.id);
    const working = sets.filter((s) => s.kind === 'working').length;
    const exercises = new Set(sets.map((s) => s.workoutExerciseId)).size;
    showToast(
      `Workout finished: ${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}, ` +
        `${working} working ${working === 1 ? 'set' : 'sets'}`,
    );
  };

  const discard = async (w: Workout): Promise<void> => {
    const ok = await confirm({
      title: 'Discard workout?',
      message: 'This deletes the workout and all of its sets. It cannot be undone.',
      confirmLabel: 'Discard',
      destructive: true,
    });
    if (ok) await core.workouts.discardWorkout(w.id);
  };

  // Finish a stale workout at the time of its last set (or its start if it has none).
  const finishStale = async (w: Workout): Promise<void> => {
    const sets = await countSets(w.id);
    if (sets.length === 0) {
      await core.workouts.discardWorkout(w.id);
      showToast('Empty workout discarded');
      return;
    }
    const last =
      sets
        .map((s) => s.completedAt)
        .sort()
        .at(-1) ?? w.startedAt;
    await core.repository.putWorkout({
      ...w,
      status: 'finished',
      finishedAt: last,
      updatedAt: last,
    });
    await core.events.emit('workout.finished', { workoutId: w.id, at: last });
  };

  const stale =
    workout !== undefined &&
    !staleAnswered &&
    Date.now() - Date.parse(workout.startedAt) > STALE_AFTER_MS;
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
        onFinish={() => run(() => finish(workout))}
        onDiscard={() => run(() => discard(workout))}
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
      <StaleWorkoutDialog
        open={stale}
        onFinish={() => {
          setStaleAnswered(true);
          run(() => finishStale(workout));
        }}
        onKeepGoing={() => setStaleAnswered(true)}
        onDiscard={() => {
          setStaleAnswered(true);
          run(() => discard(workout));
        }}
      />
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(exercise) => run(() => core.workouts.addExercise(workout.id, exercise.id))}
      />
    </section>
  );
}

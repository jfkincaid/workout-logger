import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Exercise, ScreenProps } from '../../plugin-api';
import { Sessions } from './ExercisesView';
import { useRefresh } from './useRefresh';

/** One exercise's past sessions, opened from the exercise's own page. */
export function ExerciseHistoryScreen({ params, ctx }: ScreenProps): JSX.Element {
  const version = useRefresh(ctx);
  const exerciseId = params.exerciseId ?? '';
  const [exercise, setExercise] = useState<Readonly<Exercise> | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    void ctx.history.getExercise(exerciseId).then((found) => {
      if (live) setExercise(found);
    });
    return () => {
      live = false;
    };
  }, [ctx, exerciseId, version]);

  if (exercise === undefined) return <p class="history__note">Loading…</p>;
  if (exercise === null) return <p class="history__note">Exercise not found</p>;
  return (
    <div class="history">
      <Sessions ctx={ctx} version={version} exercise={exercise} />
    </div>
  );
}

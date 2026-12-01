import type { JSX } from 'preact';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import type { SetInput } from '../../core/services/workoutService';
import { showToast } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { SetEntryRow } from './SetEntryRow';
import { SetList } from './SetList';
import { Slot } from './SlotStub';

export interface ExerciseCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
}

/** One exercise in the active workout: logged sets, then the entry row. */
export function ExerciseCard({ item, exercise }: ExerciseCardProps): JSX.Element {
  const core = useCore();
  const { data } = useQuery(
    async () => {
      const sets = (await core.repository.listSets({ workoutExerciseId: item.id })).sort(
        (a, b) => a.order - b.order,
      );
      return { sets, weightStep: await core.settings.get('weightStep') };
    },
    [item.id],
    { events: ['set.logged', 'set.edited', 'set.deleted', 'data.restored'] },
  );

  const log = (input: SetInput): void => {
    core.workouts
      .logSet(item.id, input)
      .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Could not log the set'));
  };

  const sets = data?.sets ?? [];
  const last = sets[sets.length - 1];

  return (
    <section class="card" aria-label={exercise?.name ?? 'Exercise'} data-id={item.id}>
      <h3>{exercise?.name ?? 'Unknown exercise'}</h3>
      <SetList sets={sets} />
      {data ? (
        <SetEntryRow
          // A new last set means new prefill numbers, so start the row afresh.
          key={last?.id ?? 'none'}
          weightStep={data.weightStep}
          prefill={{
            weight: last?.weight ?? null,
            reps: last?.reps ?? null,
            rir: last?.rir ?? null,
          }}
          onLog={log}
        />
      ) : null}
      <Slot name="exercise.card" />
    </section>
  );
}

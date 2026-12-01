import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Exercise, WorkoutExercise, WorkoutSet } from '../../core/model/types';
import type { SetInput } from '../../core/services/workoutService';
import { confirm, IconButton, showToast } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { ExerciseCardMenu } from './ExerciseCardMenu';
import { ExercisePicker } from './ExercisePicker';
import { SetEditSheet } from './SetEditSheet';
import { SetEntryRow } from './SetEntryRow';
import { SetList } from './SetList';
import { Slot } from './SlotStub';

export interface ExerciseCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
  /** Called after a change that sends no event (moving), so the screen reloads. */
  onChanged?: () => void;
}

/** One exercise in the active workout: logged sets, then the entry row. */
export function ExerciseCard({ item, exercise, onChanged }: ExerciseCardProps): JSX.Element {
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

  const [menuOpen, setMenuOpen] = useState(false);
  const [picker, setPicker] = useState<'swap' | 'after' | null>(null);
  const [editing, setEditing] = useState<WorkoutSet | null>(null);

  const run = (action: () => Promise<unknown>): void => {
    action().catch((e: unknown) =>
      showToast(e instanceof Error ? e.message : 'Something went wrong'),
    );
  };

  const sets = data?.sets ?? [];
  const last = sets[sets.length - 1];

  return (
    <section class="card" aria-label={exercise?.name ?? 'Exercise'} data-id={item.id}>
      <div class="card__head">
        <h3>{exercise?.name ?? 'Unknown exercise'}</h3>
        <IconButton icon="more" label="Exercise menu" onClick={() => setMenuOpen(true)} />
      </div>
      <SetList sets={sets} onSelect={setEditing} />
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
      <ExerciseCardMenu
        open={menuOpen}
        exerciseName={exercise?.name ?? 'Exercise'}
        hasSets={sets.length > 0}
        onClose={() => setMenuOpen(false)}
        onSwap={() => {
          setMenuOpen(false);
          setPicker('swap');
        }}
        onAddAfter={() => {
          setMenuOpen(false);
          setPicker('after');
        }}
        onMoveUp={() => {
          setMenuOpen(false);
          run(async () => {
            await core.workouts.moveExercise(item.id, 'up');
            onChanged?.();
          });
        }}
        onMoveDown={() => {
          setMenuOpen(false);
          run(async () => {
            await core.workouts.moveExercise(item.id, 'down');
            onChanged?.();
          });
        }}
        onRemove={() => {
          setMenuOpen(false);
          run(async () => {
            if (sets.length > 0) {
              const yes = await confirm({
                title: 'Remove this exercise?',
                message: `Its ${sets.length} logged ${sets.length === 1 ? 'set is' : 'sets are'} deleted too.`,
                confirmLabel: 'Remove',
                destructive: true,
              });
              if (!yes) return;
            }
            await core.workouts.removeExercise(item.id);
          });
        }}
      />
      <ExercisePicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        onPick={(picked) => {
          const mode = picker;
          setPicker(null);
          if (mode === 'swap') run(() => core.workouts.swapExercise(item.id, picked.id));
          else
            run(() =>
              core.workouts.addExercise(item.workoutId, picked.id, {
                afterWorkoutExerciseId: item.id,
              }),
            );
        }}
      />
      <SetEditSheet
        set={editing}
        weightStep={data?.weightStep ?? 5}
        onClose={() => setEditing(null)}
        onSave={(changes) => {
          const target = editing;
          setEditing(null);
          if (target) run(() => core.workouts.editSet(item.id, target.id, changes));
        }}
        onDelete={() => {
          const target = editing;
          setEditing(null);
          if (target) run(() => core.workouts.deleteSet(item.id, target.id));
        }}
      />
    </section>
  );
}

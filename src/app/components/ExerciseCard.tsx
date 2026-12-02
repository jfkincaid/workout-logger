import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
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
import { Slot } from '../../plugin-host/Slot';

export interface ExerciseCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
  /** Called after a change that sends no event (moving), so the screen reloads. */
  onChanged?: () => void;
}

const MAX_LAST_TIME_SETS = 4;

/** `Last time (Nov 26): 185×8 @2, 185×7 @1`, working sets only; "First time" if none. */
export function lastTimeText(
  perf: { localDate: string } | null,
  working: readonly WorkoutSet[],
  loaded: boolean,
): string {
  if (!loaded) return '';
  if (!perf || working.length === 0) return 'First time';
  const date = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${perf.localDate}T12:00:00Z`));
  const shown = working
    .slice(0, MAX_LAST_TIME_SETS)
    .map((s) => `${s.weight}×${s.reps}${s.rir !== null ? ` @${s.rir}` : ''}`)
    .join(', ');
  return `Last time (${date}): ${shown}${working.length > MAX_LAST_TIME_SETS ? ', …' : ''}`;
}

/** One exercise in the active workout: logged sets, then the entry row. */
export function ExerciseCard({ item, exercise, onChanged }: ExerciseCardProps): JSX.Element {
  const core = useCore();
  const { data } = useQuery(
    async () => {
      const sets = (await core.repository.listSets({ workoutExerciseId: item.id })).sort(
        (a, b) => a.order - b.order,
      );
      const lastTime = await core.history.lastPerformance(item.exerciseId, {
        beforeWorkoutId: item.workoutId,
      });
      return { sets, lastTime, weightStep: await core.settings.get('weightStep') };
    },
    [item.id, item.exerciseId, item.workoutId],
    { events: ['set.logged', 'set.edited', 'set.deleted', 'data.restored'] },
  );

  // A ref blocks a second tap in the same instant; the state greys the button.
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const log = (input: SetInput): void => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    core.workouts
      .logSet(item.id, input)
      .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Could not log the set'))
      .finally(() => {
        savingRef.current = false;
        setSaving(false);
      });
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
  const lastWorking = (data?.lastTime?.sets ?? []).filter((s) => s.kind === 'working');
  // With no sets yet, borrow the first working set from last time.
  const seed = last ?? lastWorking[0];

  return (
    <section class="card" aria-label={exercise?.name ?? 'Exercise'} data-id={item.id}>
      <div class="card__head">
        <h3>{exercise?.name ?? 'Unknown exercise'}</h3>
        <IconButton icon="more" label="Exercise menu" onClick={() => setMenuOpen(true)} />
      </div>
      <p class="card__last">
        {lastTimeText(data?.lastTime ?? null, lastWorking, data !== undefined)}
      </p>
      <SetList sets={sets} onSelect={setEditing} />
      {data ? (
        <SetEntryRow
          // A new last set means new prefill numbers, so start the row afresh.
          key={last?.id ?? 'none'}
          weightStep={data.weightStep}
          prefill={{
            weight: seed?.weight ?? null,
            reps: seed?.reps ?? null,
            rir: seed?.rir ?? null,
          }}
          onLog={log}
          saving={saving}
        />
      ) : null}
      <Slot
        name="workoutExercise.footer"
        workoutId={item.workoutId}
        workoutExerciseId={item.id}
        exerciseId={item.exerciseId}
      />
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

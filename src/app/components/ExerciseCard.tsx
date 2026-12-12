import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { Exercise, WorkoutExercise, WorkoutSet } from '../../core/model/types';
import type { SetInput } from '../../core/services/workoutService';
import { Button, confirm, IconButton, showToast } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { ExerciseCardMenu } from './ExerciseCardMenu';
import { ExerciseNoteSheet } from './ExerciseNoteSheet';
import { ExercisePicker } from './ExercisePicker';
import { SetEditSheet } from './SetEditSheet';
import { SetEntryRow } from './SetEntryRow';
import { SetList } from './SetList';
import { Slot } from '../../plugin-host/Slot';

export interface ExerciseCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
  /** Targets copied from the routine item this exercise came from, if any. */
  target?: { sets?: number; reps?: number } | undefined;
  /** Called after a change that sends no event (moving), so the screen reloads. */
  onChanged?: () => void;
  /** Mark this card Done (fold it). */
  onDone?: () => void;
  /** Move among the open cards as shown; the screen works out how many saved steps that is. */
  onMove?: (direction: 'up' | 'down') => Promise<void>;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  /** Called when the exercise is removed, so the screen can drop it from the Done list. */
  onRemoved?: () => void;
}

const MAX_LAST_TIME_SETS = 4;

/** `Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1`, working sets only; "First time" if none. */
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
    .map((s) => `${s.weight}×${s.reps}${s.rir !== null ? ` RIR ${s.rir}` : ''}`)
    .join(', ');
  return `Last time (${date}): ${shown}${working.length > MAX_LAST_TIME_SETS ? ', …' : ''}`;
}

/** `3 × 8`, `3 sets` or `8 reps`; empty when the routine item has no targets. */
export function targetHint(target: { sets?: number; reps?: number } | undefined): string {
  if (!target) return '';
  const { sets, reps } = target;
  if (sets !== undefined && reps !== undefined) return `${sets} × ${reps}`;
  if (sets !== undefined) return `${sets} ${sets === 1 ? 'set' : 'sets'}`;
  if (reps !== undefined) return `${reps} ${reps === 1 ? 'rep' : 'reps'}`;
  return '';
}

/** `Set 2 of 3` counting working sets; `Target reached` once they are all logged. */
export function setProgressText(
  target: { sets?: number } | undefined,
  workingDone: number,
): string {
  if (target?.sets === undefined) return '';
  return workingDone >= target.sets ? 'Target reached' : `Set ${workingDone + 1} of ${target.sets}`;
}

/** One exercise in the active workout: logged sets, then the entry row. */
export function ExerciseCard({
  item,
  exercise,
  target,
  onChanged,
  onDone,
  onMove,
  canMoveUp,
  canMoveDown,
  onRemoved,
}: ExerciseCardProps): JSX.Element {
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
  // The `item` prop is a snapshot, so keep the rest choice here once it is changed.
  const [rest, setRest] = useState<number | undefined>(item.restSeconds);
  const [editing, setEditing] = useState<WorkoutSet | null>(null);
  const [note, setNote] = useState(item.notes ?? '');
  const [noteOpen, setNoteOpen] = useState(false);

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
  const hint = targetHint(target);
  const progress = setProgressText(target, sets.filter((s) => s.kind === 'working').length);

  return (
    <section class="card" aria-label={exercise?.name ?? 'Exercise'} data-id={item.id}>
      <div class="card__head">
        <h3>{exercise?.name ?? 'Unknown exercise'}</h3>
        {onDone ? (
          <Button onClick={onDone}>
            <span aria-hidden="true">Done</span>
            <span class="visually-hidden">Done with {exercise?.name ?? 'Exercise'}</span>
          </Button>
        ) : null}
        <IconButton icon="more" label="Exercise menu" onClick={() => setMenuOpen(true)} />
      </div>
      {note ? (
        <p class="card__note">
          <span class="visually-hidden">Note: </span>
          {note}
        </p>
      ) : null}
      <p class="card__last">
        {lastTimeText(data?.lastTime ?? null, lastWorking, data !== undefined)}
      </p>
      {hint ? (
        <p class="card__last">
          Target {hint}
          {progress ? ` · ${progress}` : ''}
        </p>
      ) : null}
      <SetList sets={sets} onSelect={setEditing} />
      {data ? (
        <SetEntryRow
          // A new last set means new prefill numbers, so start the row afresh.
          key={last?.id ?? 'none'}
          weightStep={data.weightStep}
          loading={exercise}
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
        restSeconds={rest}
        canMoveUp={canMoveUp ?? true}
        canMoveDown={canMoveDown ?? true}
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
            if (onMove) await onMove('up');
            else await core.workouts.moveExercise(item.id, 'up');
            onChanged?.();
          });
        }}
        onMoveDown={() => {
          setMenuOpen(false);
          run(async () => {
            if (onMove) await onMove('down');
            else await core.workouts.moveExercise(item.id, 'down');
            onChanged?.();
          });
        }}
        onRestChange={(seconds) =>
          run(async () => {
            await core.workouts.setRestSeconds(item.id, seconds);
            setRest(seconds);
            onChanged?.();
          })
        }
        hasNote={note !== ''}
        onNote={() => {
          setMenuOpen(false);
          setNoteOpen(true);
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
            onRemoved?.();
          });
        }}
      />
      <ExerciseNoteSheet
        open={noteOpen}
        exerciseName={exercise?.name ?? 'Exercise'}
        note={note}
        onClose={() => setNoteOpen(false)}
        onSave={(text) => {
          setNoteOpen(false);
          run(async () => {
            await core.workouts.setExerciseNote(item.id, text);
            setNote(text.trim());
            onChanged?.();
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
        loading={exercise}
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

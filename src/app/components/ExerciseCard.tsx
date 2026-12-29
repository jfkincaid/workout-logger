import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { CardioPiece, Exercise, WorkoutExercise, WorkoutSet } from '../../core/model/types';
import type { PieceInput, SetInput, TimedPieceInput } from '../../core/services/workoutService';
import { isPaused } from '../../core/model/pauses';
import { Button, confirm, IconButton, showToast } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { ExerciseCardMenu } from './ExerciseCardMenu';
import { ExerciseNoteSheet } from './ExerciseNoteSheet';
import { ExercisePicker } from './ExercisePicker';
import { PieceEditSheet } from './PieceEditSheet';
import { PieceEntryRow } from './PieceEntryRow';
import { PieceList, roundsText, totalsText } from './PieceList';
import { cardioPrefill, nextPrefill } from './prefill';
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

/** `Nov 26`. */
function shortDate(localDate: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${localDate}T12:00:00Z`));
}

/** `Last time (Nov 26): 185×8 RIR 2, 185×7 RIR 1`, working sets only; "First time" if none. */
export function lastTimeText(
  perf: { localDate: string } | null,
  working: readonly WorkoutSet[],
  loaded: boolean,
): string {
  if (!loaded) return '';
  if (!perf || working.length === 0) return 'First time';
  const date = shortDate(perf.localDate);
  const shown = working
    .slice(0, MAX_LAST_TIME_SETS)
    .map((s) => `${s.weight}×${s.reps}${s.rir !== null ? ` RIR ${s.rir}` : ''}`)
    .join(', ');
  return `Last time (${date}): ${shown}${working.length > MAX_LAST_TIME_SETS ? ', …' : ''}`;
}

/** `Last time (Dec 20): 10 intervals, 25:00 · 1.8 mi`; "First time" if none. */
export function cardioLastTimeText(
  perf: { localDate: string; pieces: readonly CardioPiece[] } | null,
  loaded: boolean,
  rounds = false,
): string {
  if (!loaded) return '';
  if (!perf || perf.pieces.length === 0) return 'First time';
  if (rounds) {
    return `Last time (${shortDate(perf.localDate)}): ${roundsText(perf.pieces).replace(' · ', ', ')}`;
  }
  const count = perf.pieces.length > 1 ? `${perf.pieces.length} intervals, ` : '';
  return `Last time (${shortDate(perf.localDate)}): ${count}${totalsText(perf.pieces)}`;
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

/** One exercise in the active workout: logged sets (or cardio time), then the entry row. */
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
  const cardio = exercise?.type === 'cardio';
  const rounds = cardio && exercise.cardioStyle === 'rounds';
  const { data } = useQuery(
    async () => {
      const sets = (await core.repository.listSets({ workoutExerciseId: item.id })).sort(
        (a, b) => a.order - b.order,
      );
      const lastTime = await core.history.lastPerformance(item.exerciseId, {
        beforeWorkoutId: item.workoutId,
      });
      // Cardio pieces live on the workout exercise itself; `item` may be out of date.
      const row = (await core.repository.listWorkoutExercises(item.workoutId)).find(
        (we) => we.id === item.id,
      );
      const pieces = [...(row?.pieces ?? [])].sort((a, b) => a.order - b.order);
      // One cardio timer runs per workout; other cards say which one has it.
      let otherTimer: string | undefined;
      let paused = false;
      if (cardio) {
        const rows = await core.repository.listWorkoutExercises(item.workoutId);
        const other = rows.find((we) => we.id !== item.id && we.timerStartedAt !== undefined);
        if (other) {
          otherTimer = (await core.repository.getExercise(other.exerciseId))?.name ?? 'Exercise';
        }
        const workout = await core.repository.getWorkout(item.workoutId);
        paused = workout !== undefined && isPaused(workout);
      }
      return {
        sets,
        pieces,
        timerStartedAt: row?.timerStartedAt,
        otherTimer,
        paused,
        lastTime,
        weightStep: await core.settings.get('weightStep'),
        rateEachRound: await core.settings.get('rateEachRound'),
      };
    },
    [item.id, item.exerciseId, item.workoutId],
    {
      events: [
        'set.logged',
        'set.edited',
        'set.deleted',
        'piece.logged',
        'piece.edited',
        'piece.deleted',
        'cardioTimer.started',
        'cardioTimer.stopped',
        'workout.paused',
        'workout.unpaused',
        'workoutExercise.removed',
        'data.restored',
      ],
    },
  );

  // A ref blocks a second tap in the same instant; the state greys the button.
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const save = (action: () => Promise<unknown>, failed: string): void => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    action()
      .catch((e: unknown) => showToast(e instanceof Error ? e.message : failed))
      .finally(() => {
        savingRef.current = false;
        setSaving(false);
      });
  };
  const log = (input: SetInput): void =>
    save(() => core.workouts.logSet(item.id, input), 'Could not log the set');

  // Cardio: the entry row folds away after the first piece; Add interval brings it back.
  const [adding, setAdding] = useState(false);
  const logPiece = (input: PieceInput, count: number): void =>
    save(async () => {
      if (count > 1) await core.workouts.logPieces(item.id, input, count);
      else await core.workouts.logPiece(item.id, input);
      setAdding(false);
    }, 'Could not log the time');
  const repeatLast = (): void =>
    save(async () => {
      await core.workouts.repeatPieces(item.id, rounds ? 1 : 2);
      setAdding(false);
    }, 'Could not log the time');

  const startTimer = (): void =>
    save(async () => {
      await core.workouts.startCardioTimer(item.id);
      // Keeps the row open if the timer is then cancelled.
      setAdding(true);
    }, 'Could not start the timer');
  // Stop opens the new piece to fill in; Next goes straight on.
  const stopTimer = (extras: TimedPieceInput, next: boolean): void =>
    save(async () => {
      const piece = await core.workouts.stopCardioTimer(item.id, extras, { next });
      if (next) return;
      setAdding(false);
      setEditingPiece(piece);
    }, 'Could not log the time');
  const cancelTimer = (): void => {
    void confirm({
      title: 'Discard this timer?',
      message: "It hasn't been saved.",
      confirmLabel: 'Discard',
      destructive: true,
    }).then((yes) => {
      if (yes) save(() => core.workouts.cancelCardioTimer(item.id), 'Could not discard the timer');
    });
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const [picker, setPicker] = useState<'swap' | 'after' | null>(null);
  // The `item` prop is a snapshot, so keep the rest choice here once it is changed.
  const [rest, setRest] = useState<number | undefined>(item.restSeconds);
  const [editing, setEditing] = useState<WorkoutSet | null>(null);
  const [editingPiece, setEditingPiece] = useState<CardioPiece | null>(null);
  const [note, setNote] = useState(item.notes ?? '');
  const [noteOpen, setNoteOpen] = useState(false);

  const run = (action: () => Promise<unknown>): void => {
    action().catch((e: unknown) =>
      showToast(e instanceof Error ? e.message : 'Something went wrong'),
    );
  };

  const sets = data?.sets ?? [];
  const pieces = data?.pieces ?? [];
  const timerStartedAt = data?.timerStartedAt;
  const timing = timerStartedAt !== undefined;
  const last = sets[sets.length - 1];
  const lastWorking = (data?.lastTime?.sets ?? []).filter((s) => s.kind === 'working');
  const warmNow = sets.filter((s) => s.kind === 'warmup').length;
  const workNow = sets.filter((s) => s.kind === 'working').length;
  const hint = targetHint(target);
  const progress = setProgressText(target, workNow);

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
        {cardio
          ? cardioLastTimeText(data?.lastTime ?? null, data !== undefined, rounds)
          : lastTimeText(data?.lastTime ?? null, lastWorking, data !== undefined)}
      </p>
      {hint ? (
        <p class="card__last">
          Target {hint}
          {progress ? ` · ${progress}` : ''}
        </p>
      ) : null}
      {cardio ? (
        <>
          <PieceList pieces={pieces} onSelect={setEditingPiece} rounds={rounds} />
          {data && (pieces.length === 0 || adding || timing) ? (
            <PieceEntryRow
              // A new last piece means new prefill numbers, so start the row afresh.
              key={`${pieces.length}:${pieces[pieces.length - 1]?.id ?? 'none'}`}
              settings={exercise.cardioSettings ?? []}
              prefill={cardioPrefill(pieces, data.lastTime?.pieces ?? [], rounds ? 180 : null)}
              rounds={rounds}
              showEffort={!rounds || data.rateEachRound}
              onLog={logPiece}
              saving={saving}
              timerStartedAt={timerStartedAt}
              onStart={startTimer}
              onStop={stopTimer}
              onCancel={cancelTimer}
              startDisabled={data.paused || data.otherTimer !== undefined}
              startNote={
                data.otherTimer !== undefined
                  ? `A timer is running on ${data.otherTimer}.`
                  : undefined
              }
            />
          ) : null}
          {pieces.length > 0 && !timing ? (
            <div class="set-entry__actions">
              {adding ? null : (
                <Button onClick={() => setAdding(true)}>
                  {rounds ? 'Add round' : 'Add interval'}
                </Button>
              )}
              {pieces.length > (rounds ? 0 : 1) ? (
                <Button onClick={repeatLast} disabled={saving}>
                  {rounds ? 'Repeat last round' : 'Repeat last 2'}
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <SetList sets={sets} onSelect={setEditing} />
          {data ? (
            <SetEntryRow
              // New counts or a new last set mean new prefill numbers, so start the row afresh.
              key={`${warmNow}:${workNow}:${last?.id ?? 'none'}`}
              weightStep={data.weightStep}
              loading={exercise}
              prefill={nextPrefill(sets, data.lastTime?.sets ?? [])}
              onLog={log}
              saving={saving}
            />
          ) : null}
        </>
      )}
      <Slot
        name="workoutExercise.footer"
        workoutId={item.workoutId}
        workoutExerciseId={item.id}
        exerciseId={item.exerciseId}
      />
      <ExerciseCardMenu
        open={menuOpen}
        exerciseName={exercise?.name ?? 'Exercise'}
        hasSets={sets.length > 0 || pieces.length > 0}
        cardio={cardio}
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
            const count = cardio ? pieces.length : sets.length;
            if (count > 0 || timing) {
              const what = cardio
                ? count === 1
                  ? 'interval is'
                  : 'intervals are'
                : count === 1
                  ? 'set is'
                  : 'sets are';
              const yes = await confirm({
                title: 'Remove this exercise?',
                message: [
                  count > 0 ? `Its ${count} logged ${what} deleted too.` : '',
                  timing ? "Its running timer hasn't been saved and is discarded." : '',
                ]
                  .filter((part) => part !== '')
                  .join(' '),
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
      <PieceEditSheet
        piece={editingPiece}
        settings={exercise?.cardioSettings ?? []}
        rounds={rounds}
        showEffort={!rounds || data?.rateEachRound === true}
        onClose={() => setEditingPiece(null)}
        onSave={(changes) => {
          const target = editingPiece;
          setEditingPiece(null);
          if (target && Object.keys(changes).length > 0) {
            run(() => core.workouts.editPiece(item.id, target.id, changes));
          }
        }}
        onDelete={() => {
          const target = editingPiece;
          setEditingPiece(null);
          if (target) run(() => core.workouts.deletePiece(item.id, target.id));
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

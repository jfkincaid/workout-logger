import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type {
  Exercise,
  Routine,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../../core/model/types';
import { isRoutineDiffEmpty, type RoutineDiff } from '../../core/services/routineService';
import { Button, confirm, showActionToast, showToast } from '../../ui';
import { isReopened } from '../../core/model/pauses';
import { displayOrder, markDone, reopen } from '../doneOrder';
import { DoneCard } from '../components/DoneCard';
import { ExerciseCard } from '../components/ExerciseCard';
import { ExercisePicker } from '../components/ExercisePicker';
import { Slot } from '../../plugin-host/Slot';
import { SaveRoutineChangesDialog } from '../components/SaveRoutineChangesDialog';
import { SessionEffortSheet } from '../components/SessionEffortSheet';
import { StaleWorkoutDialog } from '../components/StaleWorkoutDialog';
import { WorkoutHeader } from '../components/WorkoutHeader';
import { useCore } from '../coreContext';
import { useKeepAwake } from '../hooks/useKeepAwake';
import { useQuery } from '../hooks/useQuery';

interface ActiveData {
  workout: Workout | undefined;
  routine: Routine | undefined;
  routines: Routine[];
  items: WorkoutExercise[];
  exercises: Map<string, Exercise>;
  /** Ids of cards marked Done for this workout, in the order marked. */
  doneIds: string[];
}

function targetOf(
  routine: Routine | undefined,
  item: WorkoutExercise,
): { sets?: number; reps?: number } | undefined {
  const ri = routine?.items.find((i) => i.id === item.routineItemId);
  if (!ri) return undefined;
  const t: { sets?: number; reps?: number } = {};
  if (ri.targetSets !== undefined) t.sets = ri.targetSets;
  if (ri.targetReps !== undefined) t.reps = ri.targetReps;
  return t;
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
      if (!workout) {
        return {
          workout,
          routine: undefined,
          routines: await core.routines.list(),
          items: [],
          exercises: new Map(),
          doneIds: [],
        };
      }
      const routine =
        workout.routineId !== null ? await core.routines.get(workout.routineId) : undefined;
      const items = (await core.repository.listWorkoutExercises(workout.id)).sort(
        (a, b) => a.order - b.order,
      );
      const exercises = new Map<string, Exercise>();
      for (const item of items) {
        const found = await core.repository.getExercise(item.exerciseId);
        if (found) exercises.set(item.exerciseId, found);
      }
      const stored = await core.settings.get('doneExercises');
      const doneIds =
        stored && stored.workoutId === workout.id
          ? stored.workoutExerciseIds.filter((id) => items.some((i) => i.id === id))
          : [];
      return { workout, routine, routines: [], items, exercises, doneIds };
    },
    [version],
    {
      events: [
        'workout.started',
        'workout.begun',
        'workout.finished',
        'workout.reopened',
        'workout.paused',
        'workout.unpaused',
        'workout.discarded',
        'workoutExercise.added',
        'workoutExercise.removed',
        'workoutExercise.swapped',
        'routine.changed',
        'data.restored',
      ],
    },
  );

  useKeepAwake(data?.workout !== undefined && !data.workout.notStarted);

  // Set once the owner answers the 12-hour question, so it isn't asked again.
  const [staleAnswered, setStaleAnswered] = useState(false);

  // Asked after finishing a routine workout whose exercise list changed.
  const [routineChanges, setRoutineChanges] = useState<
    | {
        routineId: string;
        workoutId: string;
        routineName: string;
        diff: RoutineDiff;
        plannedOrder: string[];
      }
    | undefined
  >(undefined);

  // What happens after Finish workout, in order: the routine question (above), then the effort
  // list when `askEffort` is set, then the finished message. Each waits for the one before.
  const [afterFinish, setAfterFinish] = useState<
    | {
        workoutId: string;
        /** The rating the workout already has (set only after a resume). */
        current: number | undefined;
        askEffort: boolean;
        message: string;
      }
    | undefined
  >(undefined);

  // Set when Done was tapped, so the next render scrolls the first open card into view.
  const scrollPending = useRef(false);
  const doneQueue = useRef<Promise<void>>(Promise.resolve());
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!scrollPending.current || !data) return;
    scrollPending.current = false;
    const first = listRef.current?.querySelector<HTMLElement>('section.card');
    if (!first || typeof first.scrollIntoView !== 'function') return;
    const rect = first.getBoundingClientRect();
    const header = document.querySelector('.workout-header')?.getBoundingClientRect().bottom ?? 0;
    const inView = rect.top >= header && rect.bottom <= window.innerHeight;
    if (!inView) first.scrollIntoView({ block: 'start' });
  }, [data]);

  const run = (action: () => Promise<unknown>): void => {
    action().catch((e: unknown) =>
      showToast(e instanceof Error ? e.message : 'Something went wrong'),
    );
  };

  const finishedMessage = afterFinish?.message;
  const finishedWorkoutId = afterFinish?.workoutId;
  const waiting = routineChanges !== undefined || afterFinish?.askEffort === true;
  useEffect(() => {
    if (finishedMessage === undefined || finishedWorkoutId === undefined || waiting) return;
    setAfterFinish(undefined);
    showActionToast(finishedMessage, {
      label: 'Resume',
      onClick: () => {
        // Closing the routine question first leaves the routine as it was.
        setRoutineChanges(undefined);
        run(() => core.workouts.reopenWorkout(finishedWorkoutId));
      },
    });
    // `run` and `core` never change; the message shows once the questions are closed.
  }, [finishedMessage, finishedWorkoutId, waiting]);

  if (error && !data) return <p role="alert">Could not load the workout.</p>;
  if (!data) return <section>{loading ? <p>Loading…</p> : null}</section>;

  const { workout } = data;

  const countSets = async (workoutId: string): Promise<WorkoutSet[]> =>
    core.repository.listSets({ workoutId });

  const listPieces = async (workoutId: string) =>
    (await core.repository.listWorkoutExercises(workoutId)).flatMap((we) =>
      (we.pieces ?? []).map((piece) => ({ ...piece, workoutExerciseId: we.id })),
    );

  const clearDone = (): Promise<void> => core.settings.set('doneExercises', null);

  // Reads the saved list fresh, one change at a time, so two quick taps on Done both count.
  const saveDone = (w: Workout, change: (ids: string[]) => string[]): Promise<void> => {
    const next = doneQueue.current.then(async () => {
      const stored = await core.settings.get('doneExercises');
      const current = stored && stored.workoutId === w.id ? stored.workoutExerciseIds : [];
      await core.settings.set('doneExercises', {
        workoutId: w.id,
        workoutExerciseIds: change(current),
      });
      setVersion((v) => v + 1);
    });
    doneQueue.current = next.catch(() => undefined);
    return next;
  };

  // Move among the open cards as shown, passing over folded ones in the saved order.
  const moveOpen = async (item: WorkoutExercise, direction: 'up' | 'down'): Promise<void> => {
    const saved = data.items;
    const open = saved.filter((i) => !data.doneIds.includes(i.id));
    const at = open.findIndex((i) => i.id === item.id);
    const neighbour = open[direction === 'up' ? at - 1 : at + 1];
    if (!neighbour) return;
    const steps = Math.abs(
      saved.findIndex((i) => i.id === neighbour.id) - saved.findIndex((i) => i.id === item.id),
    );
    for (let n = 0; n < steps; n += 1) await core.workouts.moveExercise(item.id, direction);
    setVersion((v) => v + 1);
  };

  const finish = async (w: Workout): Promise<void> => {
    const sets = await countSets(w.id);
    const pieces = await listPieces(w.id);
    if (sets.length === 0 && pieces.length === 0) {
      const ok = await confirm({
        title: 'Discard empty workout?',
        message: 'This workout has no sets, so there is nothing to save.',
        confirmLabel: 'Discard empty workout',
        destructive: true,
      });
      if (ok) {
        await core.workouts.discardWorkout(w.id);
        await clearDone();
      }
      return;
    }
    const ok = await confirm({
      title: 'Finish workout?',
      message: 'It will be saved to your history.',
      confirmLabel: 'Finish',
    });
    if (!ok) return;
    // Look at the routine before finishing, while the workout is still the one on screen.
    let changes: typeof routineChanges;
    if (w.routineId !== null) {
      const routine = await core.routines.get(w.routineId);
      const diff = await core.routines.diffWithWorkout(w.routineId, w.id, {
        ignoreOrder: isReopened(w),
      });
      if (routine && !isRoutineDiffEmpty(diff)) {
        // Finishing saves the order done; the routine gets the planned order kept here.
        const plannedOrder = (await core.repository.listWorkoutExercises(w.id))
          .sort((a, b) => a.order - b.order)
          .map((r) => r.id);
        changes = {
          routineId: routine.id,
          workoutId: w.id,
          routineName: routine.name,
          diff,
          plannedOrder,
        };
      }
    }
    await core.workouts.finishWorkout(w.id);
    await clearDone();
    if (changes) setRoutineChanges(changes);
    const askEffort = await core.settings.get('askSessionEffort');
    const working = sets.filter((s) => s.kind === 'working').length;
    const exercises = new Set([...sets, ...pieces].map((s) => s.workoutExerciseId)).size;
    // A cardio-only workout has no working sets to report.
    const setsText =
      working === 0 && pieces.length > 0
        ? ''
        : `, ${working} working ${working === 1 ? 'set' : 'sets'}`;
    setAfterFinish({
      workoutId: w.id,
      current: w.sessionEffort,
      askEffort,
      message:
        `Workout finished: ${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}` + setsText,
    });
  };

  const discard = async (w: Workout): Promise<void> => {
    const ok = await confirm({
      title: 'Discard workout?',
      message: 'This deletes the workout and all of its sets. It cannot be undone.',
      confirmLabel: 'Discard',
      destructive: true,
    });
    if (ok) {
      await core.workouts.discardWorkout(w.id);
      await clearDone();
    }
  };

  // Finish a stale workout at the time of its last set or cardio piece (or discard it if none).
  const finishStale = async (w: Workout): Promise<void> => {
    const logged = [...(await countSets(w.id)), ...(await listPieces(w.id))];
    if (logged.length === 0) {
      await core.workouts.discardWorkout(w.id);
      await clearDone();
      showToast('Empty workout discarded');
      return;
    }
    const last =
      logged
        .map((s) => s.completedAt)
        .sort()
        .at(-1) ?? w.startedAt;
    await core.workouts.finishWorkout(w.id, {
      finishedAt: last < w.startedAt ? w.startedAt : last,
    });
    await clearDone();
  };

  const routineDialog = routineChanges ? (
    <SaveRoutineChangesDialog
      open
      routineName={routineChanges.routineName}
      diff={routineChanges.diff}
      onSave={() => {
        const { routineId, workoutId, plannedOrder } = routineChanges;
        setRoutineChanges(undefined);
        run(async () => {
          await core.routines.applyWorkoutToRoutine(routineId, workoutId, {
            order: plannedOrder,
          });
          showToast('Routine updated');
        });
      }}
      onKeep={() => setRoutineChanges(undefined)}
    />
  ) : null;

  const effortSheet =
    afterFinish && afterFinish.askEffort && !routineChanges ? (
      <SessionEffortSheet
        open
        mode="finish"
        current={afterFinish.current}
        onPick={(n) => {
          setAfterFinish({ ...afterFinish, askEffort: false });
          run(() => core.workouts.editWorkout(afterFinish.workoutId, { sessionEffort: n }));
        }}
        onClose={() => setAfterFinish({ ...afterFinish, askEffort: false })}
      />
    ) : null;

  const stale =
    workout !== undefined &&
    !workout.notStarted &&
    !staleAnswered &&
    Date.now() - Date.parse(workout.startedAt) > STALE_AFTER_MS;
  if (!workout) {
    return (
      <section>
        <h2>Log</h2>
        <Button variant="primary" onClick={() => run(() => core.workouts.startWorkout())}>
          New workout
        </Button>
        {data.routines.length > 0 ? (
          <ul class="routine-list" aria-label="Routines">
            {data.routines.map((r) => (
              <li key={r.id} class="routine-list__item">
                <span class="routine-list__name">{r.name}</span>
                <Button onClick={() => run(() => core.workouts.startWorkout({ routineId: r.id }))}>
                  Open
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <Slot name="home.banner" />
        {routineDialog}
        {effortSheet}
      </section>
    );
  }

  return (
    <section>
      <WorkoutHeader
        workout={workout}
        onDiscard={() => run(() => discard(workout))}
        onPause={() => run(() => core.workouts.pauseWorkout(workout.id))}
        onResume={() => run(() => core.workouts.unpauseWorkout(workout.id))}
        onRename={(name) =>
          run(async () => {
            await core.workouts.renameWorkout(workout.id, name);
            setVersion((v) => v + 1);
          })
        }
      />
      <div ref={listRef}>
        {displayOrder(data.items, data.doneIds).map((item) => {
          const exercise = data.exercises.get(item.exerciseId);
          if (data.doneIds.includes(item.id)) {
            return (
              <DoneCard
                key={item.id}
                item={item}
                exercise={exercise}
                onReopen={() => run(() => saveDone(workout, (ids) => reopen(ids, item.id)))}
              />
            );
          }
          const open = data.items.filter((i) => !data.doneIds.includes(i.id));
          const at = open.findIndex((i) => i.id === item.id);
          return (
            <ExerciseCard
              key={item.id}
              item={item}
              exercise={exercise}
              target={targetOf(data.routine, item)}
              onChanged={() => setVersion((v) => v + 1)}
              onDone={() =>
                run(async () => {
                  scrollPending.current = true;
                  await saveDone(workout, (ids) => markDone(ids, item.id));
                })
              }
              onMove={(direction) => moveOpen(item, direction)}
              canMoveUp={at > 0}
              canMoveDown={at < open.length - 1}
              onRemoved={() => {
                if (data.doneIds.includes(item.id)) {
                  run(() => saveDone(workout, (ids) => reopen(ids, item.id)));
                }
              }}
            />
          );
        })}
      </div>
      <Button onClick={() => setPicking(true)}>Add exercise</Button>
      <div class="finish-workout">
        {workout.notStarted ? (
          <>
            <Button
              variant="primary"
              onClick={() => run(() => core.workouts.beginWorkout(workout.id))}
            >
              Start workout
            </Button>
            <p class="start-hint">Or just log your first set</p>
          </>
        ) : (
          <Button variant="primary" onClick={() => run(() => finish(workout))}>
            Finish workout
          </Button>
        )}
      </div>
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
      {routineDialog}
      {effortSheet}
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(exercise) => run(() => core.workouts.addExercise(workout.id, exercise.id))}
      />
    </section>
  );
}

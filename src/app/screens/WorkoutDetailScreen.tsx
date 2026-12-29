import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { REOPEN_WITHIN_MS } from '../../core/services/workoutService';
import { formatDuration, formatLocalDate, formatTimeOfDay } from '../../core/model/time';
import { activeMs } from '../../core/model/pauses';
import { NOTES_MAX_LENGTH } from '../../core/model/validation';
import type { WorkoutDetail } from '../../core/services/historyService';
import { Slot } from '../../plugin-host/Slot';
import { Button, EFFORT_WORDS, Stack, confirm, effortText, setText, showToast } from '../../ui';
import { ExerciseCard } from '../components/ExerciseCard';
import { ExercisePicker } from '../components/ExercisePicker';
import { PieceList } from '../components/PieceList';
import { SessionEffortSheet } from '../components/SessionEffortSheet';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { goBack as goBackTo, type BackTarget } from '../back';
import { navigate, useRoute } from '../router';
import { fromLocalInput, toLocalInput } from './localTime';

const WORKOUT_BACK: BackTarget = { fallback: '/log', useHistory: true };

/** Back to where the person came from; straight to Log when the app was opened on this screen. */
function goBack(): void {
  goBackTo(WORKOUT_BACK);
}

const BACK = (
  <a
    class="back-link"
    href="#/log"
    onClick={(e) => {
      e.preventDefault();
      goBack();
    }}
  >
    <span aria-hidden="true">‹</span>
    Back
  </a>
);

/** `7 Very hard`, or `6` when the number has no words (the spoken form of `7 · Very hard`). */
function effortName(n: number): string {
  const words = EFFORT_WORDS[n];
  return words ? `${n} ${words}` : String(n);
}

/** One workout from any day: read it, or press Edit to change it (section 10, task 34). */
export function WorkoutDetailScreen(): JSX.Element {
  const core = useCore();
  const route = useRoute();
  const id = route.name === 'workout' ? route.id : '';
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [rating, setRating] = useState(false);
  const [draft, setDraft] = useState({ name: '', notes: '', start: '' });

  const { data, error, loading } = useQuery<WorkoutDetail | null>(
    () => core.history.getWorkout(id),
    [id],
    {
      events: [
        'workout.edited',
        'workout.deleted',
        'workout.finished',
        'workout.reopened',
        'workoutExercise.added',
        'workoutExercise.removed',
        'workoutExercise.swapped',
        'set.logged',
        'set.edited',
        'set.deleted',
        'piece.logged',
        'piece.edited',
        'piece.deleted',
        'exercise.changed',
        'data.restored',
      ],
    },
  );

  // Resume workout shows only while nothing else is in progress.
  const { data: busy } = useQuery(async () => (await core.workouts.getActive()) !== undefined, [], {
    events: [
      'workout.started',
      'workout.finished',
      'workout.reopened',
      'workout.discarded',
      'data.restored',
    ],
  });

  const run = (action: () => Promise<unknown>): void => {
    action().catch((e: unknown) =>
      showToast(e instanceof Error ? e.message : 'Something went wrong'),
    );
  };

  if (error && !data) return <p role="alert">Could not load the workout.</p>;
  if (!data) {
    return data === null ? notFound() : <section>{loading ? <p>Loading…</p> : null}</section>;
  }

  const { workout, exercises } = data;
  const finished = workout.status === 'finished';
  const when = `${formatLocalDate(workout.localDate)}, ${formatTimeOfDay(workout.startedAt, workout.timeZone)}`;
  const duration =
    workout.finishedAt !== null
      ? formatDuration(Math.round(activeMs(workout, Date.parse(workout.finishedAt)) / 1000))
      : null;

  const canResume =
    finished &&
    workout.finishedAt !== null &&
    Date.now() - Date.parse(workout.finishedAt) < REOPEN_WITHIN_MS &&
    busy === false;

  const resume = (): void => {
    run(async () => {
      await core.workouts.reopenWorkout(workout.id);
      navigate('/log');
    });
  };

  const startEditing = (): void => {
    setDraft({
      name: workout.name ?? '',
      notes: workout.notes ?? '',
      start: toLocalInput(workout.startedAt, workout.timeZone),
    });
    setEditing(true);
  };

  const saveDetails = (): void => {
    const changes: { name?: string; notes?: string; startedAt?: string } = {};
    if (draft.name.trim() !== (workout.name ?? '')) changes.name = draft.name;
    if (draft.notes.trim() !== (workout.notes ?? '')) changes.notes = draft.notes;
    const startedAt = fromLocalInput(draft.start, workout.timeZone);
    if (startedAt === null) {
      showToast('Enter a start date and time');
      return;
    }
    if (
      startedAt !== workout.startedAt &&
      toLocalInput(workout.startedAt, workout.timeZone) !== draft.start
    ) {
      changes.startedAt = startedAt;
    }
    if (Object.keys(changes).length === 0) {
      showToast('Nothing changed');
      return;
    }
    run(async () => {
      await core.workouts.editWorkout(workout.id, changes);
      showToast('Saved');
    });
  };

  const remove = (): void => {
    run(async () => {
      const yes = await confirm({
        title: 'Delete this workout?',
        message: 'The workout and all of its sets are deleted. This cannot be undone.',
        confirmLabel: 'Delete workout',
        destructive: true,
      });
      if (!yes) return;
      await core.workouts.deleteWorkout(workout.id);
      goBack();
      showToast('Workout deleted');
    });
  };

  return (
    <section>
      {BACK}
      <h2>{workout.name ?? 'Workout'}</h2>
      <p class="card__last workout-detail__when">
        {when}
        {duration !== null ? ` · ${duration}` : ' · in progress'}
      </p>
      {finished ? (
        <button
          type="button"
          class="effort-button"
          aria-label={
            workout.sessionEffort === undefined
              ? 'Effort, not rated'
              : `Effort, ${effortName(workout.sessionEffort)}`
          }
          onClick={() => setRating(true)}
        >
          <span class="effort-button__label">Effort</span>
          <span>
            {workout.sessionEffort === undefined ? 'Not rated' : effortText(workout.sessionEffort)}
          </span>
        </button>
      ) : null}
      {finished ? (
        <SessionEffortSheet
          open={rating}
          mode="edit"
          current={workout.sessionEffort}
          onPick={(n) => {
            setRating(false);
            run(() => core.workouts.editWorkout(workout.id, { sessionEffort: n }));
          }}
          onClear={() => {
            setRating(false);
            run(() => core.workouts.editWorkout(workout.id, { sessionEffort: null }));
          }}
          onClose={() => setRating(false)}
        />
      ) : null}
      {workout.notes && !editing ? <p>{workout.notes}</p> : null}

      {!finished ? (
        <p>
          This workout is still in progress. Finish it on the <a href="#/log">Log tab</a> first.
        </p>
      ) : (
        <div class="workout-detail__actions">
          <Stack row>
            <Button
              variant={editing ? 'primary' : 'default'}
              onClick={() => (editing ? setEditing(false) : startEditing())}
            >
              {editing ? 'Done' : 'Edit'}
            </Button>
            {canResume ? <Button onClick={resume}>Resume workout</Button> : null}
          </Stack>
        </div>
      )}

      {finished && !editing ? <Slot name="workoutDetail.summary" workoutId={workout.id} /> : null}

      {editing ? (
        <Stack>
          <label for="wd-name">Name</label>
          <input
            type="text"
            id="wd-name"
            aria-label="Workout name"
            value={draft.name}
            onInput={(e) => setDraft({ ...draft, name: e.currentTarget.value })}
          />
          <label for="wd-started">Started</label>
          <input
            type="datetime-local"
            id="wd-started"
            aria-label="Start date and time"
            value={draft.start}
            onInput={(e) => setDraft({ ...draft, start: e.currentTarget.value })}
          />
          <label for="wd-notes">Notes</label>
          <textarea
            id="wd-notes"
            aria-label="Workout notes"
            rows={3}
            maxLength={NOTES_MAX_LENGTH}
            value={draft.notes}
            onInput={(e) => setDraft({ ...draft, notes: e.currentTarget.value })}
          />
          <Button variant="primary" onClick={saveDetails}>
            Save details
          </Button>
        </Stack>
      ) : null}

      {exercises.length === 0 ? <p>No exercises in this workout.</p> : null}
      {exercises.map(({ workoutExercise, exercise, sets }) =>
        editing ? (
          <ExerciseCard key={workoutExercise.id} item={workoutExercise} exercise={exercise} />
        ) : (
          <section key={workoutExercise.id} class="card" aria-label={exercise.name}>
            <div class="card__head">
              <h3>{exercise.name}</h3>
            </div>
            {workoutExercise.notes ? (
              <p class="card__note">
                <span class="visually-hidden">Note: </span>
                {workoutExercise.notes}
              </p>
            ) : null}
            {exercise.type === 'cardio' ? (
              workoutExercise.pieces?.length ? (
                <PieceList
                  pieces={[...workoutExercise.pieces].sort((a, b) => a.order - b.order)}
                  rounds={exercise.cardioStyle === 'rounds'}
                />
              ) : (
                <p class="card__last card__empty">No time logged</p>
              )
            ) : sets.length === 0 ? (
              <p class="card__last card__empty">No sets logged</p>
            ) : (
              <ol class="set-list" aria-label="Sets">
                {sets.map((s, i) => (
                  <li key={s.id} class="set-list__item">
                    <span class="set-list__num">{i + 1}</span>{' '}
                    {s.kind === 'warmup' ? <span class="set-list__kind">W </span> : null}
                    <span class="set-list__load">{setText(s.weight, s.reps, exercise)}</span>
                    {s.rir !== null ? <span class="set-list__rir"> RIR {s.rir}</span> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ),
      )}

      {editing ? (
        <Stack>
          <Button onClick={() => setPicking(true)}>Add exercise</Button>
          <Button variant="danger" onClick={remove}>
            Delete workout
          </Button>
          <ExercisePicker
            open={picking}
            onClose={() => setPicking(false)}
            onPick={(picked) => {
              setPicking(false);
              run(() => core.workouts.addExercise(workout.id, picked.id));
            }}
          />
        </Stack>
      ) : null}

      <Slot name="workoutDetail.footer" workoutId={workout.id} />
    </section>
  );

  function notFound(): JSX.Element {
    return (
      <section>
        {BACK}
        <h2>Workout</h2>
        <p>This workout was not found. It may have been deleted.</p>
      </section>
    );
  }
}

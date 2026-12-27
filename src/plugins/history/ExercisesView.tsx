import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { Exercise, LocalDate, PluginContext } from '../../plugin-api';
import { dayLabel, groupBy, setLabel } from './format';
import { cardioLabel, pieceTotals } from './summary';

export const PAGE_SIZE = 20;

export function ExercisesView({
  ctx,
  version,
}: {
  ctx: PluginContext;
  version: number;
}): JSX.Element {
  const [exercises, setExercises] = useState<Readonly<Exercise>[] | null>(null);
  const [selected, setSelected] = useState<Readonly<Exercise> | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const all = await ctx.history.listExercises({ includeArchived: true });
      const withHistory: Readonly<Exercise>[] = [];
      for (const exercise of all) {
        if (await ctx.history.lastPerformance(exercise.id)) withHistory.push(exercise);
      }
      withHistory.sort((a, b) => a.name.localeCompare(b.name));
      if (live) setExercises(withHistory);
    })();
    return () => {
      live = false;
    };
  }, [ctx, version]);

  if (selected) {
    return (
      <Sessions ctx={ctx} version={version} exercise={selected} onBack={() => setSelected(null)} />
    );
  }
  if (exercises === null) return <p class="history__note">Loading…</p>;
  if (exercises.length === 0) return <p class="history__note">No exercise history yet.</p>;

  return (
    <ul class="history__list">
      {exercises.map((exercise) => (
        <li key={exercise.id}>
          <button type="button" class="history__row" onClick={() => setSelected(exercise)}>
            <span class="history__name">{exercise.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface Session {
  id: string;
  date: LocalDate;
  body: JSX.Element;
}

/** One entry per workout, newest first: its sets, or for cardio its total. */
async function loadSessions(ctx: PluginContext, exercise: Readonly<Exercise>): Promise<Session[]> {
  if (exercise.type === 'cardio') {
    const rows = await ctx.history.piecesForExercise(exercise.id);
    return groupBy(rows, (row) => row.workout.id).map(([id, items]) => {
      const { seconds, miles } = pieceTotals(items.map((item) => item.piece));
      const count = items.length > 1 ? ` · ${items.length} intervals` : '';
      return {
        id,
        date: items[0]?.workout.localDate ?? '',
        body: <p class="history__total">{cardioLabel(seconds, miles) + count}</p>,
      };
    });
  }
  const rows = await ctx.history.setsForExercise(exercise.id, { kind: 'all' });
  return groupBy(rows, (row) => row.workout.id).map(([id, items]) => ({
    id,
    date: items[0]?.workout.localDate ?? '',
    body: (
      <ol class="history__sets">
        {items
          .map((item) => item.set)
          .sort((a, b) => a.order - b.order)
          .map((set) => (
            <li key={set.id}>{setLabel(set, exercise)}</li>
          ))}
      </ol>
    ),
  }));
}

export function Sessions({
  ctx,
  version,
  exercise,
  onBack,
}: {
  ctx: PluginContext;
  version: number;
  exercise: Readonly<Exercise>;
  onBack?: () => void;
}): JSX.Element {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);

  useEffect(() => {
    let live = true;
    void loadSessions(ctx, exercise).then((list) => {
      if (live) setSessions(list);
    });
    return () => {
      live = false;
    };
  }, [ctx, version, exercise]);

  return (
    <div>
      {onBack ? (
        <button type="button" class="history__back" onClick={onBack}>
          ‹ Exercises
        </button>
      ) : null}
      <h2>{exercise.name}</h2>
      {sessions === null ? <p class="history__note">Loading…</p> : null}
      {sessions !== null && sessions.length === 0 ? (
        <p class="history__note">No sessions yet.</p>
      ) : null}
      <ul class="history__list">
        {sessions?.slice(0, shown).map((session) => (
          <li key={session.id} class="history__session">
            <a
              class="history__date"
              href={ctx.ui.linkTo({ core: 'workout', workoutId: session.id })}
            >
              {dayLabel(session.date, true)}
            </a>
            {session.body}
          </li>
        ))}
      </ul>
      {sessions !== null && sessions.length > shown ? (
        <button type="button" class="history__more" onClick={() => setShown(shown + PAGE_SIZE)}>
          Show more
        </button>
      ) : null}
    </div>
  );
}

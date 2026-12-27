import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { PluginContext, WorkoutSummary } from '../../plugin-api';
import { dayLabel, durationLabel, groupBy, monthKey, monthLabel } from './format';
import { cardioLabel } from './summary';
import { WeekCard } from './WeekCard';

/** How far the row slides to show the Delete button (matches `.history__delete` in history.css). */
const OPEN_PX = 88;
/** A swipe that ends further left than this snaps open; a shorter one snaps closed. */
const SNAP_PX = 60;
/** Movement before we decide whether a touch is a scroll or a swipe. */
const DECIDE_PX = 10;

function capture(el: Element, pointerId: number, on: boolean): void {
  try {
    if (on) el.setPointerCapture(pointerId);
    else el.releasePointerCapture(pointerId);
  } catch {
    // Not supported or the pointer is already gone: dragging still works without it.
  }
}

interface RowProps {
  summary: WorkoutSummary;
  ctx: PluginContext;
  swipeable: boolean;
  open: boolean;
  onOpen(id: string | null): void;
}

function WorkoutRow({ summary, ctx, swipeable, open, onOpen }: RowProps): JSX.Element {
  const { workout, exerciseCount, workingSetCount, cardioSeconds, durationSeconds } = summary;
  const [dragX, setDragX] = useState<number | null>(null);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    from: number;
    mode: 'undecided' | 'drag' | 'scroll';
  } | null>(null);
  const swallowClick = useRef(false);

  const restingX = open ? -OPEN_PX : 0;
  const x = dragX ?? restingX;

  const onPointerDown = (e: PointerEvent): void => {
    if (!swipeable || !e.isPrimary) return;
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      from: restingX,
      mode: 'undecided',
    };
  };

  const onPointerMove = (e: PointerEvent): void => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.mode === 'scroll') return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.mode === 'undecided') {
      if (Math.abs(dy) > DECIDE_PX && Math.abs(dy) > Math.abs(dx)) {
        g.mode = 'scroll';
        return;
      }
      if (Math.abs(dx) <= DECIDE_PX) return;
      g.mode = 'drag';
      capture(e.currentTarget as Element, e.pointerId, true);
    }
    setDragX(Math.min(0, Math.max(-OPEN_PX, g.from + dx)));
  };

  const finish = (e: PointerEvent, cancelled: boolean): void => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.mode !== 'drag') return;
    capture(e.currentTarget as Element, e.pointerId, false);
    // The click that follows a drag must not open the workout.
    swallowClick.current = true;
    setTimeout(() => {
      swallowClick.current = false;
    }, 100);
    const end = cancelled ? g.from : Math.min(0, Math.max(-OPEN_PX, g.from + (e.clientX - g.x)));
    setDragX(null);
    if (end <= -SNAP_PX) onOpen(workout.id);
    else if (open) onOpen(null);
  };

  const onClick = (e: MouseEvent): void => {
    if (swallowClick.current || open) {
      e.preventDefault();
      if (open && !swallowClick.current) onOpen(null);
    }
  };

  const remove = (): void => {
    onOpen(null);
    void ctx.workouts?.requestDelete(workout.id);
  };

  const row = (
    <a
      class="history__row"
      href={ctx.ui.linkTo({ core: 'workout', workoutId: workout.id })}
      style={swipeable ? { transform: `translateX(${x}px)` } : undefined}
      data-dragging={dragX !== null ? 'true' : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => finish(e, false)}
      onPointerCancel={(e) => finish(e, true)}
      onClick={onClick}
    >
      <span class="history__main">
        <span class="history__date">{dayLabel(workout.localDate)}</span>
        <span class="history__name">{workout.name ?? 'Workout'}</span>
      </span>
      <span class="history__meta">
        {[
          durationLabel(durationSeconds),
          `${exerciseCount} ${exerciseCount === 1 ? 'exercise' : 'exercises'}`,
          workingSetCount === 0 && cardioSeconds > 0
            ? `Cardio ${cardioLabel(cardioSeconds, 0)}`
            : `${workingSetCount} ${workingSetCount === 1 ? 'set' : 'sets'}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </a>
  );

  if (!swipeable) return <li>{row}</li>;

  return (
    <li class={open ? 'history__swipe history__swipe--open' : 'history__swipe'}>
      <button
        type="button"
        class="history__delete"
        tabIndex={open ? 0 : -1}
        aria-hidden={open ? undefined : 'true'}
        onClick={remove}
      >
        Delete
      </button>
      {row}
    </li>
  );
}

export function WorkoutsView({
  ctx,
  version,
}: {
  ctx: PluginContext;
  version: number;
}): JSX.Element {
  const [rows, setRows] = useState<WorkoutSummary[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const swipeable = ctx.workouts !== undefined;

  useEffect(() => {
    let live = true;
    void ctx.history.listWorkouts({ order: 'newest' }).then((list) => {
      if (live) setRows(list);
    });
    return () => {
      live = false;
    };
  }, [ctx, version]);

  // A tap anywhere outside the open row closes it.
  useEffect(() => {
    if (openId === null) return;
    const close = (e: Event): void => {
      const inside = (e.target as Element | null)?.closest('.history__swipe--open');
      if (!inside) setOpenId(null);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [openId]);

  if (rows === null) return <p class="history__note">Loading…</p>;
  if (rows.length === 0) return <p class="history__note">No workouts yet.</p>;

  return (
    <div>
      <WeekCard ctx={ctx} version={version} />
      {groupBy(rows, (row) => monthKey(row.workout.localDate)).map(([key, items]) => (
        <section key={key} class="history__month">
          <h2>{monthLabel(key)}</h2>
          <ul class="history__list">
            {items.map((summary) => (
              <WorkoutRow
                key={summary.workout.id}
                summary={summary}
                ctx={ctx}
                swipeable={swipeable}
                open={openId === summary.workout.id}
                onOpen={setOpenId}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

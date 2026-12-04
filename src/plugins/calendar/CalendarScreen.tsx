import { useEffect, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { DaySummary, LocalDate, ScreenProps, WorkoutSummary } from '../../plugin-api';
import { dayLabel, monthLabel } from '../history/format';
import { useRefresh } from '../history/useRefresh';
import {
  addMonths,
  localDateOf,
  monthGrid,
  monthOf,
  monthRange,
  weekdayLabels,
  type Month,
} from './grid';
import './calendar.css';

/** A sideways drag longer than this changes the month. */
const SWIPE_PX = 50;

export function CalendarScreen({ ctx }: ScreenProps): JSX.Element {
  const today = localDateOf(ctx.platform.now());
  const [month, setMonth] = useState<Month>(() => monthOf(today));
  const [weekStartsOn, setWeekStartsOn] = useState<0 | 1>(0);
  const [days, setDays] = useState<DaySummary[]>([]);
  const [selected, setSelected] = useState<LocalDate | null>(null);
  const [dayWorkouts, setDayWorkouts] = useState<WorkoutSummary[]>([]);
  const version = useRefresh(ctx);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let live = true;
    void ctx.settings.core().then((core) => {
      if (live) setWeekStartsOn(core.weekStartsOn);
    });
    return () => {
      live = false;
    };
  }, [ctx]);

  useEffect(() => {
    let live = true;
    const { from, to } = monthRange(month);
    void ctx.history.workoutDays(from, to).then((list) => {
      if (live) setDays(list);
    });
    return () => {
      live = false;
    };
  }, [ctx, month, version]);

  useEffect(() => {
    if (selected === null) {
      setDayWorkouts([]);
      return;
    }
    let live = true;
    void ctx.history
      .listWorkouts({ from: selected, to: selected, order: 'oldest' })
      .then((list) => {
        if (live) setDayWorkouts(list);
      });
    return () => {
      live = false;
    };
  }, [ctx, selected, version]);

  const key = `${month.year}-${String(month.month).padStart(2, '0')}`;
  const withWorkouts = new Set(days.map((d) => d.localDate));
  const total = days.reduce((sum, d) => sum + d.workoutIds.length, 0);

  const go = (delta: number): void => {
    setMonth((m) => addMonths(m, delta));
    setSelected(null);
  };

  const onPointerDown = (e: PointerEvent): void => {
    start.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent): void => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  return (
    <div class="calendar">
      <div class="calendar__bar">
        <button
          type="button"
          class="calendar__arrow"
          aria-label="Previous month"
          onClick={() => go(-1)}
        >
          ‹
        </button>
        <h2 class="calendar__title">{monthLabel(key)}</h2>
        <button type="button" class="calendar__arrow" aria-label="Next month" onClick={() => go(1)}>
          ›
        </button>
      </div>
      <div
        class="calendar__grid"
        role="grid"
        aria-label={monthLabel(key)}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
      >
        <div class="calendar__week calendar__week--head" role="row">
          {weekdayLabels(weekStartsOn).map((label) => (
            <span key={label} class="calendar__weekday" role="columnheader">
              {label}
            </span>
          ))}
        </div>
        {monthGrid(month, weekStartsOn).map((week, i) => (
          <div key={i} class="calendar__week" role="row">
            {week.map((date, j) =>
              date === null ? (
                <span key={j} class="calendar__blank" role="gridcell" />
              ) : (
                <button
                  key={date}
                  type="button"
                  role="gridcell"
                  class="calendar__day"
                  data-today={date === today ? 'true' : undefined}
                  data-has-workout={withWorkouts.has(date) ? 'true' : undefined}
                  aria-pressed={selected === date}
                  aria-label={`${dayLabel(date, true)}${withWorkouts.has(date) ? ', workout' : ''}`}
                  onClick={() => setSelected(selected === date ? null : date)}
                >
                  <span>{Number(date.slice(8))}</span>
                  <span class="calendar__dot" aria-hidden="true" />
                </button>
              ),
            )}
          </div>
        ))}
      </div>
      <p class="calendar__count">
        {total} {total === 1 ? 'workout' : 'workouts'} this month
      </p>
      {selected !== null && (
        <section class="calendar__day-list">
          <h3>{dayLabel(selected, true)}</h3>
          {dayWorkouts.length === 0 ? (
            <p class="calendar__note">No workouts this day.</p>
          ) : (
            <ul>
              {dayWorkouts.map(({ workout, exerciseCount }) => (
                <li key={workout.id}>
                  <a
                    class="calendar__workout"
                    href={ctx.ui.linkTo({ core: 'workout', workoutId: workout.id })}
                  >
                    <span>{workout.name ?? 'Workout'}</span>
                    <span class="calendar__meta">
                      {exerciseCount} {exerciseCount === 1 ? 'exercise' : 'exercises'}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

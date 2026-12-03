import { useEffect, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { SlotProps } from '../../plugin-api';
import { Button } from '../../ui';
import { ADJUST_SECONDS, formatClock, type RestTimer } from './restTimer';
import './restBar.css';

export function RestBar({
  timer,
  workoutId,
}: SlotProps & { timer: RestTimer }): JSX.Element | null {
  const [view, setView] = useState(() => timer.view());
  useEffect(() => {
    setView(timer.view());
    return timer.subscribe(() => setView(timer.view()));
  }, [timer]);

  if (view.kind === 'idle') return null;
  if (workoutId !== undefined && view.workoutId !== workoutId) return null;

  if (view.kind === 'over') {
    return (
      <div class="rest-bar rest-bar--over" role="status">
        <strong>Rest over</strong>
      </div>
    );
  }
  if (view.kind === 'ended') {
    return (
      <div class="rest-bar" role="status">
        <span>Rest ended {formatClock(view.agoMs)} ago</span>
      </div>
    );
  }
  return (
    <div class="rest-bar" role="timer" aria-label="Rest timer">
      <strong class="rest-bar__time">{formatClock(view.remainingMs)}</strong>
      <Button onClick={() => void timer.adjust(-ADJUST_SECONDS)}>−15 s</Button>
      <Button onClick={() => void timer.adjust(ADJUST_SECONDS)}>+15 s</Button>
      <Button onClick={() => void timer.skip()}>Skip</Button>
    </div>
  );
}

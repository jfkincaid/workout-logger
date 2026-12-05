import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Workout } from '../../core/model/types';
import { Button, IconButton, Sheet } from '../../ui';
import { Slot } from '../../plugin-host/Slot';

export interface WorkoutHeaderProps {
  workout: Workout;
  onRename: (name: string) => void;
  onFinish: () => void;
  onDiscard: () => void;
}

/** "1:05:09" or "5:09". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const ss = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function WorkoutHeader({
  workout,
  onRename,
  onFinish,
  onDiscard,
}: WorkoutHeaderProps): JSX.Element {
  const [now, setNow] = useState(() => Date.now());
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header class="workout-header">
      <button
        type="button"
        class="workout-header__name"
        aria-label="Rename workout"
        onClick={() => {
          setDraft(workout.name ?? '');
          setRenaming(true);
        }}
      >
        {workout.name ?? 'Workout'}
      </button>
      <span class="workout-header__time" aria-label="Elapsed time">
        {formatElapsed(now - Date.parse(workout.startedAt))}
      </span>
      <Button variant="primary" onClick={onFinish}>
        Finish
      </Button>
      <IconButton icon="more" label="Workout menu" onClick={() => setMenuOpen(true)} />
      <Slot name="workout.header" workoutId={workout.id} />
      <Sheet open={menuOpen} title="Workout" onClose={() => setMenuOpen(false)}>
        <Button
          variant="danger"
          onClick={() => {
            setMenuOpen(false);
            onDiscard();
          }}
        >
          Discard workout
        </Button>
        <Button onClick={() => setMenuOpen(false)}>Cancel</Button>
      </Sheet>
      <Sheet open={renaming} title="Rename workout" onClose={() => setRenaming(false)}>
        <input
          type="text"
          aria-label="Workout name"
          value={draft}
          onInput={(e) => setDraft(e.currentTarget.value)}
        />
        <Button
          variant="primary"
          onClick={() => {
            onRename(draft);
            setRenaming(false);
          }}
        >
          Save
        </Button>
      </Sheet>
    </header>
  );
}

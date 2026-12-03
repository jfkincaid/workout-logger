import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { ScreenProps } from '../../plugin-api';
import { ExercisesView } from './ExercisesView';
import { WorkoutsView } from './WorkoutsView';
import { useRefresh } from './useRefresh';
import './history.css';

type Mode = 'workouts' | 'exercises';

export function HistoryScreen({ ctx }: ScreenProps): JSX.Element {
  const [mode, setMode] = useState<Mode>('workouts');
  const version = useRefresh(ctx);
  return (
    <div class="history">
      <div class="history__toggle" role="group" aria-label="Show">
        <button
          type="button"
          class="chip"
          aria-pressed={mode === 'workouts'}
          onClick={() => setMode('workouts')}
        >
          Workouts
        </button>
        <button
          type="button"
          class="chip"
          aria-pressed={mode === 'exercises'}
          onClick={() => setMode('exercises')}
        >
          Exercises
        </button>
      </div>
      {mode === 'workouts' ? (
        <WorkoutsView ctx={ctx} version={version} />
      ) : (
        <ExercisesView ctx={ctx} version={version} />
      )}
    </div>
  );
}

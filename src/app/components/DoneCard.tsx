import type { JSX } from 'preact';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { Icon } from '../../ui';
import { setText } from '../../ui/loading';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { roundsText, totalsText } from './PieceList';

export interface DoneCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
  onReopen: () => void;
}

/** An exercise marked Done: one row with its working sets or cardio time. Tap to reopen. */
export function DoneCard({ item, exercise, onReopen }: DoneCardProps): JSX.Element {
  const core = useCore();
  const cardio = exercise?.type === 'cardio';
  const { data } = useQuery(
    async () => {
      const sets = (await core.repository.listSets({ workoutExerciseId: item.id })).sort(
        (a, b) => a.order - b.order,
      );
      const row = (await core.repository.listWorkoutExercises(item.workoutId)).find(
        (we) => we.id === item.id,
      );
      return { sets, pieces: row?.pieces ?? [] };
    },
    [item.id, item.workoutId],
    {
      events: [
        'set.logged',
        'set.edited',
        'set.deleted',
        'piece.logged',
        'piece.edited',
        'piece.deleted',
        'data.restored',
      ],
    },
  );
  const name = exercise?.name ?? 'Unknown exercise';
  const summary = (): string => {
    if (data === undefined) return '';
    if (cardio) {
      if (data.pieces.length === 0) return 'No time logged';
      return exercise.cardioStyle === 'rounds' ? roundsText(data.pieces) : totalsText(data.pieces);
    }
    const working = data.sets.filter((s) => s.kind === 'working');
    if (working.length === 0) return 'No working sets';
    return working.map((s) => setText(s.weight, s.reps, exercise ?? {})).join(', ');
  };
  const text = summary();
  return (
    <button
      type="button"
      class="done-card"
      aria-label={`Reopen ${name}`}
      data-id={item.id}
      onClick={onReopen}
    >
      <Icon name="check" size={20} />
      <span class="done-card__name">{name}</span>
      <span class="done-card__sets">{text}</span>
    </button>
  );
}

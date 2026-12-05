import type { JSX } from 'preact';
import type { Exercise, WorkoutExercise } from '../../core/model/types';
import { Icon } from '../../ui';
import { setText } from '../../ui/loading';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';

export interface DoneCardProps {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
  onReopen: () => void;
}

/** An exercise marked Done: one row with its working sets. Tap to reopen. */
export function DoneCard({ item, exercise, onReopen }: DoneCardProps): JSX.Element {
  const core = useCore();
  const { data } = useQuery(
    async () =>
      (await core.repository.listSets({ workoutExerciseId: item.id })).sort(
        (a, b) => a.order - b.order,
      ),
    [item.id],
    { events: ['set.logged', 'set.edited', 'set.deleted', 'data.restored'] },
  );
  const name = exercise?.name ?? 'Unknown exercise';
  const working = (data ?? []).filter((s) => s.kind === 'working');
  const text =
    data === undefined
      ? ''
      : working.length === 0
        ? 'No working sets'
        : working.map((s) => setText(s.weight, s.reps, exercise ?? {})).join(', ');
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

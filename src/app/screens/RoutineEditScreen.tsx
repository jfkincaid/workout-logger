import { useState } from 'preact/hooks';
import type { Routine } from '../../core/model/types';
import type { RoutineItemTargets } from '../../core/services/routineService';
import { Button, Stack, confirm, showToast } from '../../ui';
import { ExercisePicker } from '../components/ExercisePicker';
import { RoutineItemRow } from '../components/RoutineItemRow';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { navigate, useRoute } from '../router';

interface EditData {
  routine: Routine | undefined;
  names: Map<string, string>;
  cardioIds: Set<string>;
}

export function RoutineEditScreen() {
  const core = useCore();
  const route = useRoute();
  const id = route.name === 'routine' ? route.id : '';
  const [picking, setPicking] = useState(false);

  const { data, error } = useQuery<EditData>(
    async () => {
      const routine = await core.routines.get(id);
      const exercises = await core.exercises.list({ includeArchived: true });
      return {
        routine,
        names: new Map(exercises.map((e) => [e.id, e.archived ? `${e.name} (archived)` : e.name])),
        cardioIds: new Set(exercises.filter((e) => e.type === 'cardio').map((e) => e.id)),
      };
    },
    [id],
    { events: ['routine.changed', 'exercise.changed', 'data.restored'] },
  );

  // Runs a change, and shows the problem (for example "Name must be 1 to 80 characters") if it fails.
  const run = async (change: () => Promise<unknown>): Promise<void> => {
    try {
      await change();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'That change did not work');
    }
  };

  const routine = data?.routine;
  if (error) return <p role="alert">Could not load the routine.</p>;
  if (!data) return <p>Loading…</p>;
  if (!routine) {
    return (
      <section>
        <h2>Routine</h2>
        <p>This routine was not found.</p>
        <a class="back-link" href="#/routines">
          <span aria-hidden="true">‹</span>
          Back to routines
        </a>
      </section>
    );
  }

  const items = [...routine.items].sort((a, b) => a.order - b.order);

  const archive = async (): Promise<void> => {
    const ok = await confirm({
      title: 'Archive this routine?',
      message: `"${routine.name}" will be hidden from your routines. Your past workouts are not changed.`,
      confirmLabel: 'Archive',
      destructive: true,
    });
    if (!ok) return;
    await run(async () => {
      await core.routines.archive(routine.id);
      navigate('/routines');
    });
  };

  return (
    <section>
      <h2>Routine</h2>
      <a class="routine-edit__back back-link" href="#/routines">
        <span aria-hidden="true">‹</span>
        Back to routines
      </a>
      {routine.archived && (
        <p>Archived. It isn't offered on Log or Routines until you unarchive it.</p>
      )}
      <Stack>
        <label class="setting-row">
          <span>Name</span>
          <input
            type="text"
            aria-label="Routine name"
            key={routine.name}
            defaultValue={routine.name}
            onChange={(e) =>
              void run(() => core.routines.rename(routine.id, e.currentTarget.value))
            }
          />
        </label>
        {items.length === 0 && <p>No exercises yet.</p>}
        <ul class="routine-items" aria-label="Exercises in this routine">
          {items.map((item, index) => (
            <RoutineItemRow
              key={item.id}
              item={item}
              exerciseName={data.names.get(item.exerciseId) ?? 'Unknown exercise'}
              cardio={data.cardioIds.has(item.exerciseId)}
              isFirst={index === 0}
              isLast={index === items.length - 1}
              onTargets={(t: RoutineItemTargets) =>
                void run(() => core.routines.setItemTargets(routine.id, item.id, t))
              }
              onMoveUp={() =>
                void run(() => core.routines.moveItem(routine.id, item.id, index - 1))
              }
              onMoveDown={() =>
                void run(() => core.routines.moveItem(routine.id, item.id, index + 1))
              }
              onRemove={() => void run(() => core.routines.removeItem(routine.id, item.id))}
            />
          ))}
        </ul>
        <Button variant="primary" onClick={() => setPicking(true)}>
          Add exercise
        </Button>
        <Button
          onClick={() =>
            void run(async () => {
              const copy = await core.routines.duplicate(routine.id);
              navigate(`/routines/${copy.id}`);
            })
          }
        >
          Duplicate routine
        </Button>
        {routine.archived ? (
          <Button onClick={() => void run(() => core.routines.unarchive(routine.id))}>
            Unarchive routine
          </Button>
        ) : (
          <Button variant="danger" onClick={() => void archive()}>
            Archive routine
          </Button>
        )}
      </Stack>
      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(exercise) => void run(() => core.routines.addItem(routine.id, exercise.id))}
      />
    </section>
  );
}

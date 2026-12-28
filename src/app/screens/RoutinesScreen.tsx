import { useState } from 'preact/hooks';
import { Button, Sheet, Stack, showToast } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { navigate } from '../router';

export function RoutinesScreen() {
  const core = useCore();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const { data, error } = useQuery(() => core.routines.list({ includeArchived: true }), [], {
    events: ['routine.changed', 'data.restored'],
  });

  const create = async (): Promise<void> => {
    try {
      const routine = await core.routines.create(name);
      setCreating(false);
      setName('');
      navigate(`/routines/${routine.id}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not create the routine');
    }
  };

  const start = async (routineId: string): Promise<void> => {
    try {
      await core.workouts.startWorkout({ routineId });
      navigate('/log');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not start the workout');
    }
  };

  const active = (data ?? []).filter((r) => !r.archived);
  const archived = (data ?? []).filter((r) => r.archived);
  const shown = showArchived ? [...active, ...archived] : active;

  return (
    <section>
      <h2>Routines</h2>
      <Button variant="primary" onClick={() => setCreating(true)}>
        New routine
      </Button>
      {error && <p role="alert">Could not load routines.</p>}
      {archived.length > 0 && (
        <p>
          <label>
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.currentTarget.checked)}
            />{' '}
            Show archived
          </label>
        </p>
      )}
      {data && shown.length === 0 && (
        <p>{data.length === 0 ? 'No routines yet.' : 'All your routines are archived.'}</p>
      )}
      <ul class="routine-list" aria-label="Routines">
        {shown.map((routine) => (
          <li key={routine.id} class="routine-list__item">
            <a class="routine-list__open" href={`#/routines/${routine.id}`}>
              <span class="routine-list__name">{routine.name}</span>
              <span class="routine-list__meta">
                {routine.archived && 'Archived · '}
                {routine.items.length} {routine.items.length === 1 ? 'exercise' : 'exercises'}
                {' · '}
                <span class="routine-list__edit">Edit</span>
              </span>
            </a>
            {!routine.archived && <Button onClick={() => void start(routine.id)}>Use</Button>}
          </li>
        ))}
      </ul>
      <Sheet open={creating} title="New routine" onClose={() => setCreating(false)}>
        <Stack>
          <input
            type="text"
            aria-label="Routine name"
            placeholder="Name"
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
          <Button variant="primary" onClick={() => void create()}>
            Create
          </Button>
        </Stack>
      </Sheet>
    </section>
  );
}

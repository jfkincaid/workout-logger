import { useState } from 'preact/hooks';
import { Button, Sheet, Stack, showToast } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { navigate } from '../router';

export function RoutinesScreen() {
  const core = useCore();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const { data, error } = useQuery(() => core.routines.list(), [], {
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

  return (
    <section>
      <h2>Routines</h2>
      <Button variant="primary" onClick={() => setCreating(true)}>
        New routine
      </Button>
      {error && <p role="alert">Could not load routines.</p>}
      {data && data.length === 0 && <p>No routines yet.</p>}
      <ul aria-label="Routines">
        {(data ?? []).map((routine) => (
          <li key={routine.id}>
            <Stack row>
              <a href={`#/routines/${routine.id}`}>
                {routine.name} ({routine.items.length}{' '}
                {routine.items.length === 1 ? 'exercise' : 'exercises'})
              </a>
              <Button onClick={() => void start(routine.id)}>Start</Button>
            </Stack>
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

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Exercise, Id } from '../../core/model/types';
import { Button, Sheet } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { navigate } from '../router';
import { EMPTY_FILTERS, ExerciseFilters, matchesFilters, type Filters } from './ExerciseFilters';

// Gym shorthand: "bench db" finds the dumbbell bench press.
const SHORTHAND: Record<string, string> = { db: 'dumbbell', bb: 'barbell', kb: 'kettlebell' };

/** Every word typed must appear somewhere in the name, in any order, ignoring case. */
export function matchesSearch(name: string, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = name.toLowerCase();
  return words.every((w) => haystack.includes(w) || haystack.includes(SHORTHAND[w] ?? '\0'));
}

/** Recently used exercises first (keeping their recent order), then the rest in the given order. */
export function putRecentFirst(exercises: Exercise[], recentIds: Id[]): Exercise[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const recent: Exercise[] = [];
  for (const id of recentIds) {
    const found = byId.get(id);
    if (found) {
      recent.push(found);
      byId.delete(id);
    }
  }
  return [...recent, ...exercises.filter((e) => byId.has(e.id))];
}

export interface ExercisePickerProps {
  open: boolean;
  onClose: () => void;
  onPick: (exercise: Exercise) => void;
}

interface PickerData {
  exercises: Exercise[];
  recentIds: Id[];
}

export function ExercisePicker({ open, onClose, onPick }: ExercisePickerProps): JSX.Element | null {
  const core = useCore();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  const { data, error } = useQuery<PickerData>(
    async () => {
      const exercises = await core.exercises.list();
      const workouts = await core.repository.listWorkouts({
        status: 'finished',
        order: 'newest',
        limit: 10,
      });
      const recentIds: Id[] = [];
      for (const workout of workouts) {
        const items = await core.repository.listWorkoutExercises(workout.id);
        for (const item of items) {
          if (!recentIds.includes(item.exerciseId)) recentIds.push(item.exerciseId);
        }
      }
      return { exercises, recentIds };
    },
    [],
    { events: ['exercise.changed', 'workout.finished', 'workout.edited', 'data.restored'] },
  );

  const shown = putRecentFirst(data?.exercises ?? [], data?.recentIds ?? []).filter(
    (e) => matchesSearch(e.name, search) && matchesFilters(e, filters),
  );

  const close = (): void => {
    setSearch('');
    setFilters(EMPTY_FILTERS);
    onClose();
  };

  return (
    <Sheet
      open={open}
      title="Choose an exercise"
      onClose={close}
      header={
        <>
          <input
            type="search"
            class="picker-search"
            aria-label="Search exercises"
            placeholder="Search"
            value={search}
            onInput={(e) => setSearch(e.currentTarget.value)}
          />
          <ExerciseFilters
            value={filters}
            onChange={setFilters}
            count={data ? shown.length : null}
          />
        </>
      }
    >
      {error && <p role="alert">Could not load exercises.</p>}
      <ul class="picker-list" aria-label="Exercises">
        {shown.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              onClick={() => {
                onPick(exercise);
                close();
              }}
            >
              {exercise.name}
            </button>
          </li>
        ))}
      </ul>
      {data && shown.length === 0 && <p>No exercises match.</p>}
      <Button
        onClick={() => {
          close();
          navigate('/library/new');
        }}
      >
        Create custom exercise
      </Button>
    </Sheet>
  );
}

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Equipment, Exercise, Id, Muscle } from '../../core/model/types';
import { Button, Chip, Sheet } from '../../ui';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';
import { navigate } from '../router';

export const EQUIPMENT: Equipment[] = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'smith',
  'kettlebell',
  'bodyweight',
  'band',
  'other',
];

export const MUSCLES: Muscle[] = [
  'chest',
  'back',
  'lats',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lower_back',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'abductors',
  'calves',
  'full_body',
  'other',
];

export const label = (value: string): string => {
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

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
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [cardioOnly, setCardioOnly] = useState(false);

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
    (e) =>
      matchesSearch(e.name, search) &&
      (equipment === null || e.equipment === equipment) &&
      (muscle === null || e.primaryMuscle === muscle) &&
      (!cardioOnly || e.type === 'cardio'),
  );

  const close = (): void => {
    setSearch('');
    setEquipment(null);
    setMuscle(null);
    setCardioOnly(false);
    onClose();
  };

  return (
    <Sheet open={open} title="Choose an exercise" onClose={close}>
      <input
        type="search"
        aria-label="Search exercises"
        placeholder="Search"
        value={search}
        onInput={(e) => setSearch(e.currentTarget.value)}
      />
      <div role="group" aria-label="Equipment">
        {EQUIPMENT.map((value) => (
          <Chip
            key={value}
            label={label(value)}
            selected={equipment === value}
            onClick={() => setEquipment(equipment === value ? null : value)}
          />
        ))}
      </div>
      <div role="group" aria-label="Muscle">
        <Chip
          label="Cardio"
          selected={cardioOnly}
          onClick={() => {
            setCardioOnly(!cardioOnly);
            setMuscle(null);
          }}
        />
        {MUSCLES.map((value) => (
          <Chip
            key={value}
            label={label(value)}
            selected={muscle === value}
            onClick={() => {
              setMuscle(muscle === value ? null : value);
              setCardioOnly(false);
            }}
          />
        ))}
      </div>
      {error && <p role="alert">Could not load exercises.</p>}
      <ul aria-label="Exercises">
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

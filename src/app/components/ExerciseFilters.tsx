import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Equipment, Exercise, Muscle } from '../../core/model/types';
import { Button, Sheet } from '../../ui';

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

export type ExerciseType = 'all' | 'strength' | 'cardio';

export interface Filters {
  type: ExerciseType;
  equipment: Equipment | null;
  muscle: Muscle | null;
}

export const EMPTY_FILTERS: Filters = { type: 'all', equipment: null, muscle: null };

const TYPES: ExerciseType[] = ['all', 'strength', 'cardio'];

export function matchesFilters(exercise: Exercise, filters: Filters): boolean {
  const cardio = exercise.type === 'cardio';
  return (
    (filters.type === 'all' || (filters.type === 'cardio') === cardio) &&
    (filters.equipment === null || exercise.equipment === filters.equipment) &&
    (filters.muscle === null || exercise.primaryMuscle === filters.muscle)
  );
}

interface FilterMenuProps<T extends string> {
  title: 'Equipment' | 'Muscle';
  values: T[];
  value: T | null;
  onPick: (value: T | null) => void;
}

/** One menu button, its ✕ while a value is set, and the sheet that lists the values. */
function FilterMenu<T extends string>({
  title,
  values,
  value,
  onPick,
}: FilterMenuProps<T>): JSX.Element {
  const [open, setOpen] = useState(false);
  const noun = title.toLowerCase();
  const shown = value === null ? title : value === 'other' ? `Other ${noun}` : label(value);
  const options: (T | null)[] = [null, ...values];

  return (
    <div class={value === null ? 'filter-menu-pill' : 'filter-menu-pill filter-menu-pill--set'}>
      <button
        type="button"
        class={value === null ? 'filter-menu' : 'filter-menu filter-menu--set'}
        aria-label={`${title}: ${value === null ? 'any' : shown}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {shown}
        {value === null && <span aria-hidden="true"> ▾</span>}
      </button>
      {value !== null && (
        <button
          type="button"
          class="filter-menu__clear"
          aria-label={`Clear ${noun}`}
          onClick={() => onPick(null)}
        >
          ✕
        </button>
      )}
      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        <ul class="filter-options">
          {options.map((option) => (
            <li key={option ?? 'any'}>
              <button
                type="button"
                aria-pressed={option === value}
                onClick={() => {
                  onPick(option);
                  setOpen(false);
                }}
              >
                {option === null ? `Any ${noun}` : label(option)}
                {option === value && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          ))}
        </ul>
        <Button onClick={() => setOpen(false)}>Cancel</Button>
      </Sheet>
    </div>
  );
}

export interface ExerciseFiltersProps {
  value: Filters;
  onChange: (filters: Filters) => void;
  /** How many exercises match; null (not loaded yet) or 0 hides the line. */
  count: number | null;
}

/** The type switch, the Equipment and Muscle menus and the count line. */
export function ExerciseFilters({ value, onChange, count }: ExerciseFiltersProps): JSX.Element {
  return (
    <div class="filters">
      <div class="segmented" role="group" aria-label="Exercise type">
        {TYPES.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={value.type === type}
            onClick={() =>
              onChange(type === 'cardio' ? { ...EMPTY_FILTERS, type } : { ...value, type })
            }
          >
            {label(type)}
          </button>
        ))}
      </div>
      {value.type !== 'cardio' && (
        <div class="filter-menus">
          <FilterMenu
            title="Equipment"
            values={EQUIPMENT}
            value={value.equipment}
            onPick={(equipment) => onChange({ ...value, equipment })}
          />
          <FilterMenu
            title="Muscle"
            values={MUSCLES}
            value={value.muscle}
            onPick={(muscle) => onChange({ ...value, muscle })}
          />
        </div>
      )}
      <p class="filter-count" aria-live="polite">
        {count ? `${count} ${count === 1 ? 'exercise' : 'exercises'}` : ''}
      </p>
    </div>
  );
}

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Exercise } from '../../core/model/types';
import { Button } from '../../ui';
import {
  EMPTY_FILTERS,
  ExerciseFilters,
  matchesFilters,
  type Filters,
} from '../components/ExerciseFilters';
import { matchesSearch } from '../components/ExercisePicker';
import { useCore } from '../coreContext';
import { useQuery } from '../hooks/useQuery';

function Section(props: { title: string; items: Exercise[] }): JSX.Element | null {
  if (props.items.length === 0) return null;
  return (
    <section aria-label={props.title}>
      <h3>{props.title}</h3>
      <ul class="more-list">
        {props.items.map((e) => (
          <li key={e.id}>
            <a class="more-list__row" href={`#/library/${encodeURIComponent(e.id)}`}>
              {e.archived ? `${e.name} (archived)` : e.name}
              <span aria-hidden="true">›</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Every exercise, built-in and custom, with search, filters and an Archived toggle. */
export function LibraryScreen(): JSX.Element {
  const core = useCore();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [showArchived, setShowArchived] = useState(false);

  const { data, error } = useQuery<Exercise[]>(
    () => core.exercises.list({ includeArchived: true }),
    [],
    { events: ['exercise.changed', 'data.restored'] },
  );

  const shown = (data ?? []).filter(
    (e) =>
      (showArchived || !e.archived) && matchesSearch(e.name, search) && matchesFilters(e, filters),
  );
  const custom = shown.filter((e) => e.source === 'custom');
  const builtin = shown.filter((e) => e.source === 'builtin');

  return (
    <section>
      <h2>Library</h2>
      <a class="back-link" href="#/more">
        <span aria-hidden="true">‹</span>
        More
      </a>
      <input
        type="search"
        aria-label="Search exercises"
        placeholder="Search"
        value={search}
        onInput={(e) => setSearch(e.currentTarget.value)}
      />
      <ExerciseFilters value={filters} onChange={setFilters} count={data ? shown.length : null} />
      <label>
        <input
          type="checkbox"
          checked={showArchived}
          onChange={(e) => setShowArchived(e.currentTarget.checked)}
        />{' '}
        Archived
      </label>
      <p>
        <Button onClick={() => (window.location.hash = '#/library/new')}>
          Create custom exercise
        </Button>
      </p>
      {error && !data && <p role="alert">Could not load exercises.</p>}
      <Section title="Custom" items={custom} />
      <Section title="Built-in" items={builtin} />
      {data && shown.length === 0 && <p>No exercises match.</p>}
    </section>
  );
}

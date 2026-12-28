import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import type { Exercise } from '../../core/model/types';
import {
  EMPTY_FILTERS,
  EQUIPMENT,
  ExerciseFilters,
  matchesFilters,
  type Filters,
} from './ExerciseFilters';

const make = (id: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...extra,
});

describe('matchesFilters', () => {
  const list = [
    make('plain'),
    make('strength', { type: 'strength', equipment: 'machine', primaryMuscle: 'back' }),
    make('cardio', { type: 'cardio', equipment: 'machine', primaryMuscle: 'full_body' }),
    make('machine-chest', { equipment: 'machine' }),
  ];
  const ids = (filters: Partial<Filters>) =>
    list.filter((e) => matchesFilters(e, { ...EMPTY_FILTERS, ...filters })).map((e) => e.id);

  it('narrows by type', () => {
    expect(ids({})).toHaveLength(4);
    expect(ids({ type: 'strength' })).toEqual(['plain', 'strength', 'machine-chest']);
    expect(ids({ type: 'cardio' })).toEqual(['cardio']);
  });

  it('narrows by equipment, muscle, or both', () => {
    expect(ids({ equipment: 'machine' })).toEqual(['strength', 'cardio', 'machine-chest']);
    expect(ids({ muscle: 'chest' })).toEqual(['plain', 'machine-chest']);
    expect(ids({ equipment: 'machine', muscle: 'chest' })).toEqual(['machine-chest']);
  });
});

describe('ExerciseFilters', () => {
  afterEach(cleanup);

  const view = (filters: Partial<Filters> = {}, count: number | null = 23) => {
    const onChange = vi.fn();
    const value = { ...EMPTY_FILTERS, ...filters };
    const result = render(<ExerciseFilters value={value} onChange={onChange} count={count} />);
    return { onChange, ...result };
  };
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

  it('lists the equipment in a sheet, and picking one closes it', () => {
    const { onChange } = view();
    click('Equipment: any');
    const sheet = screen.getByRole('dialog', { name: 'Equipment' });
    const rows = within(within(sheet).getByRole('list')).getAllByRole('button');
    expect(rows).toHaveLength(EQUIPMENT.length + 1);
    expect(rows[0]?.textContent).toContain('Any equipment');
    expect(rows[0]?.getAttribute('aria-pressed')).toBe('true');
    click('Barbell');
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_FILTERS, equipment: 'barbell' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a set value with a button that clears it', () => {
    const { onChange } = view({ equipment: 'barbell' });
    expect(screen.getByRole('button', { name: 'Equipment: Barbell' })).toBeTruthy();
    click('Clear equipment');
    expect(onChange).toHaveBeenCalledWith(EMPTY_FILTERS);
  });

  it('changes nothing on Cancel', () => {
    const { onChange } = view();
    click('Muscle: any');
    click('Cancel');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clears both menus when Cardio is picked, and hides them while on Cardio', () => {
    const first = view({ equipment: 'barbell', muscle: 'chest' });
    click('Cardio');
    expect(first.onChange).toHaveBeenCalledWith({ ...EMPTY_FILTERS, type: 'cardio' });
    cleanup();
    view({ type: 'cardio' });
    expect(screen.queryByRole('button', { name: /^(Equipment|Muscle):/ })).toBeNull();
  });

  it('says which Other is set', () => {
    view({ equipment: 'other', muscle: 'other' });
    expect(screen.getByRole('button', { name: 'Equipment: Other equipment' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Muscle: Other muscle' })).toBeTruthy();
  });

  it('counts the matches, and says nothing for none', () => {
    view({}, 1);
    expect(screen.getByText('1 exercise')).toBeTruthy();
    cleanup();
    view({}, 23);
    expect(screen.getByText('23 exercises')).toBeTruthy();
    cleanup();
    view({}, 0);
    expect(screen.queryByText(/exercises?$/)).toBeNull();
  });
});

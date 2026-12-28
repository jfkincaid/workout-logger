import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { RoutineEditScreen } from './RoutineEditScreen';
import { RoutinesScreen } from './RoutinesScreen';

const make = (id: string, name: string): Exercise => ({
  id,
  name,
  equipment: 'other',
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

async function setup() {
  const { repo } = createMemoryRepository();
  await repo.putExercise(make('a', 'Bench Press (Barbell)'));
  await repo.putExercise(make('b', 'Shoulder Press (Dumbbell)'));
  await repo.putExercise(make('c', 'Triceps Pushdown (Cable)'));
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  const view = (ui: preact.ComponentChild) =>
    render(
      <CoreContext.Provider value={core}>
        {ui}
        <ConfirmHost />
      </CoreContext.Provider>,
    );
  return { core, view };
}

const names = (): string[] =>
  within(screen.getByLabelText('Exercises in this routine'))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('strong')?.textContent ?? '');

describe('Routines screens', () => {
  afterEach(() => {
    cleanup();
    window.location.hash = '';
  });

  it('builds Push Day with three exercises and reorders one', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Push Day');
    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    await screen.findByText('No exercises yet.');

    for (const name of [
      'Bench Press (Barbell)',
      'Shoulder Press (Dumbbell)',
      'Triceps Pushdown (Cable)',
    ]) {
      fireEvent.click(screen.getByRole('button', { name: 'Add exercise' }));
      fireEvent.click(await screen.findByRole('button', { name }));
      await waitFor(() => expect(names()).toContain(name));
    }
    expect(names()).toEqual([
      'Bench Press (Barbell)',
      'Shoulder Press (Dumbbell)',
      'Triceps Pushdown (Cable)',
    ]);

    // Move the last exercise to the top.
    const last = screen.getByText('Triceps Pushdown (Cable)').closest('li')!;
    fireEvent.click(within(last).getByRole('button', { name: 'Move up' }));
    await waitFor(() => expect(names()[1]).toBe('Triceps Pushdown (Cable)'));
    fireEvent.click(
      within(screen.getByText('Triceps Pushdown (Cable)').closest('li')!).getByRole('button', {
        name: 'Move up',
      }),
    );
    await waitFor(() => expect(names()[0]).toBe('Triceps Pushdown (Cable)'));

    // Set targets on the first item.
    fireEvent.change(screen.getByLabelText('Sets for Triceps Pushdown (Cable)'), {
      target: { value: '3' },
    });
    await waitFor(async () => {
      const saved = await core.routines.get(routine.id);
      expect(saved?.items.map((i) => i.targetSets)).toEqual([3, undefined, undefined]);
    });
  });

  it('lists routines with counts, and archives after confirming', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    await core.routines.addItem(routine.id, 'a');
    view(<RoutinesScreen />);
    await screen.findByText('Pull Day');
    expect(screen.getByText(/^1 exercise ·/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use' })).toBeTruthy();
    cleanup();

    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive routine' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    await waitFor(async () => expect((await core.routines.list()).length).toBe(0));
  });

  it('lays out each exercise with labelled numeric boxes and compact buttons', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Push Day');
    await core.routines.addItem(routine.id, 'a');
    await core.routines.addItem(routine.id, 'b');
    await core.routines.addItem(routine.id, 'c');
    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    const list = await screen.findByLabelText('Exercises in this routine');
    expect(list.classList.contains('routine-items')).toBe(true);
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    for (const li of items) {
      expect(li.classList.contains('routine-item')).toBe(true);
      expect(within(li).getByText('Sets')).toBeTruthy();
      expect(within(li).getByText('Reps')).toBeTruthy();
      expect(within(li).getByText('Rest')).toBeTruthy();
      expect(within(li).getByRole('combobox').textContent).toContain('Default');
      const boxes = within(li).getAllByRole('textbox');
      expect(boxes).toHaveLength(2);
      for (const box of boxes) expect(box.getAttribute('inputmode')).toBe('numeric');
      expect(within(li).getByRole('button', { name: 'Remove' })).toBeTruthy();
    }
    const up = within(items[0]!).getByRole('button', { name: 'Move up' }) as HTMLButtonElement;
    const down = within(items[2]!).getByRole('button', { name: 'Move down' }) as HTMLButtonElement;
    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(true);
  });

  it('hides Sets and Reps for a cardio item but not a strength one', async () => {
    const { core, view } = await setup();
    const walk = await core.exercises.createCustom({
      name: 'Walk',
      equipment: 'other',
      primaryMuscle: 'full_body',
      type: 'cardio',
    });
    const routine = await core.routines.create('Mixed');
    await core.routines.addItem(routine.id, 'a');
    await core.routines.addItem(routine.id, walk.id);
    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    await screen.findByLabelText('Sets for Bench Press (Barbell)');
    expect(screen.getByLabelText('Reps for Bench Press (Barbell)')).toBeTruthy();
    expect(screen.queryByLabelText('Sets for Walk')).toBeNull();
    expect(screen.queryByLabelText('Reps for Walk')).toBeNull();
    expect(screen.getByLabelText('Rest for Walk')).toBeTruthy();
  });

  it('sets a routine item rest time from the picker and back to Default', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Push Day');
    await core.routines.addItem(routine.id, 'a');
    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    const picker = (await screen.findByLabelText(
      'Rest for Bench Press (Barbell)',
    )) as HTMLSelectElement;
    const labels = Array.from(picker.options).map((o) => o.textContent);
    expect(labels).toEqual([
      'Default',
      '0:30',
      '1:00',
      '1:30',
      '2:00',
      '2:30',
      '3:00',
      '3:30',
      '4:00',
      '4:30',
      '5:00',
    ]);
    fireEvent.change(picker, { target: { value: '90' } });
    await waitFor(async () =>
      expect((await core.routines.get(routine.id))?.items[0]?.restSeconds).toBe(90),
    );
    await waitFor(() =>
      expect(
        (screen.getByLabelText('Rest for Bench Press (Barbell)') as HTMLSelectElement).value,
      ).toBe('90'),
    );
    fireEvent.change(screen.getByLabelText('Rest for Bench Press (Barbell)'), {
      target: { value: '' },
    });
    await waitFor(async () =>
      expect((await core.routines.get(routine.id))?.items[0]?.restSeconds).toBeUndefined(),
    );
  });

  it('shows each routine as a box with a link and a separate Use button', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    await core.routines.addItem(routine.id, 'a');
    view(<RoutinesScreen />);
    const list = await screen.findByLabelText('Routines');
    expect(list.classList.contains('routine-list')).toBe(true);
    const [item] = within(list).getAllByRole('listitem') as [HTMLElement];
    expect(item.classList.contains('routine-list__item')).toBe(true);
    const link = within(item).getByRole('link', { name: /Pull Day/ });
    expect(link.textContent).toContain('1 exercise');
    const start = within(item).getByRole('button', { name: 'Use' });
    expect(link.contains(start)).toBe(false);
  });

  it('ends each row line in Edit inside the routine link, beside a Use button', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    await core.routines.addItem(routine.id, 'a');
    view(<RoutinesScreen />);
    const list = await screen.findByLabelText('Routines');
    const [item] = within(list).getAllByRole('listitem') as [HTMLElement];
    expect(item.querySelector('.routine-list__meta')?.textContent).toBe('1 exercise · Edit');
    const link = within(item).getByRole('link');
    expect(link.getAttribute('href')).toBe(`#/routines/${routine.id}`);
    expect(link.querySelector('.routine-list__edit')?.textContent).toBe('Edit');
    expect(within(item).getByRole('button', { name: 'Use' })).toBeTruthy();
  });

  it('reads Archived, count and Edit on an archived row, with no Use button', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    await core.routines.addItem(routine.id, 'a');
    await core.routines.archive(routine.id);
    view(<RoutinesScreen />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Show archived' }));
    await screen.findByText('Pull Day');
    const [item] = within(screen.getByLabelText('Routines')).getAllByRole('listitem') as [
      HTMLElement,
    ];
    expect(item.querySelector('.routine-list__meta')?.textContent).toBe(
      'Archived · 1 exercise · Edit',
    );
    expect(within(item).queryByRole('button', { name: 'Use' })).toBeNull();
  });

  it('has no Show archived box when no routine is archived', async () => {
    const { core, view } = await setup();
    await core.routines.create('Push Day');
    view(<RoutinesScreen />);
    await screen.findByText('Push Day');
    expect(screen.queryByRole('checkbox', { name: 'Show archived' })).toBeNull();
  });

  it('lists archived routines, without Use, only while Show archived is ticked', async () => {
    const { core, view } = await setup();
    await core.routines.create('Push Day');
    const pull = await core.routines.create('Pull Day');
    await core.routines.addItem(pull.id, 'a');
    await core.routines.archive(pull.id);
    view(<RoutinesScreen />);
    await screen.findByText('Push Day');
    expect(screen.queryByText('Pull Day')).toBeNull();

    const box = screen.getByRole('checkbox', { name: 'Show archived' });
    fireEvent.click(box);
    await screen.findByText('Pull Day');
    const items = within(screen.getByLabelText('Routines')).getAllByRole('listitem');
    expect(items.map((li) => li.querySelector('.routine-list__name')?.textContent)).toEqual([
      'Push Day',
      'Pull Day',
    ]);
    expect(items[1]!.textContent).toContain('Archived · 1 exercise');
    expect(within(items[1]!).queryByRole('button', { name: 'Use' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Use' })).toHaveLength(1);

    fireEvent.click(box);
    await waitFor(() => expect(screen.queryByText('Pull Day')).toBeNull());
  });

  it('says when every routine is archived', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    await core.routines.archive(routine.id);
    view(<RoutinesScreen />);
    await screen.findByText('All your routines are archived.');
    expect(screen.queryByText('No routines yet.')).toBeNull();
  });

  it('unarchives a routine from its screen without confirming', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    await core.routines.archive(routine.id);
    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    const line = "Archived. It isn't offered on Log or Routines until you unarchive it.";
    await screen.findByText(line);
    expect(screen.queryByRole('button', { name: 'Archive routine' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unarchive routine' }));
    await screen.findByRole('button', { name: 'Archive routine' });
    expect(screen.queryByText(line)).toBeNull();
    expect((await core.routines.get(routine.id))?.archived).toBe(false);
  });

  it('has a styled Back to routines link in the editor', async () => {
    const { core, view } = await setup();
    const routine = await core.routines.create('Pull Day');
    window.location.hash = `#/routines/${routine.id}`;
    view(<RoutineEditScreen />);
    const back = await screen.findByRole('link', { name: 'Back to routines' });
    expect(back.classList.contains('back-link')).toBe(true);
  });
});

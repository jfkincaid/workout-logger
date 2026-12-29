import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { createCore } from '../../core';
import type { Core } from '../../core';
import type { CardioPiece, CardioSetting, Exercise } from '../../core/model/types';
import { createMemoryRepository } from '../../core/services/testRepo';
import { ConfirmHost } from '../../ui';
import { CoreContext } from '../coreContext';
import { ExerciseCard } from './ExerciseCard';

const stamp = '2026-12-01T00:00:00.000Z';

const make = (cardioSettings: CardioSetting[]): Exercise => ({
  id: 'walk',
  name: 'Walk (Treadmill)',
  equipment: 'machine',
  primaryMuscle: 'full_body',
  secondaryMuscles: [],
  source: 'custom',
  archived: false,
  createdAt: stamp,
  updatedAt: stamp,
  type: 'cardio',
  cardioSettings,
});

/** A card with one logged piece, its row tapped so the sheet is open. */
async function open(
  settings: CardioSetting[],
  values: Partial<CardioPiece> = {},
  rounds?: { rate: boolean },
): Promise<{ core: Core; rowId: string; pieceId: string; dialog: HTMLElement }> {
  const exercise: Exercise = {
    ...make(settings),
    ...(rounds ? { cardioStyle: 'rounds' as const } : {}),
  };
  const { repo } = createMemoryRepository();
  await repo.putExercise(exercise);
  const core = createCore({
    repository: repo as never,
    platform: {} as never,
    clock: () => new Date('2026-12-01T10:00:00Z'),
  });
  if (rounds) await core.settings.set('rateEachRound', rounds.rate);
  const workout = await core.workouts.startWorkout();
  const item = await core.workouts.addExercise(workout.id, exercise.id);
  const piece = await core.workouts.logPiece(item.id, {
    seconds: 150,
    distance: 0.15,
    speed: 3.5,
    incline: 2,
    level: null,
    effort: 4,
    ...values,
  });
  render(
    <CoreContext.Provider value={core}>
      <ExerciseCard item={item} exercise={exercise} />
      <ConfirmHost />
    </CoreContext.Provider>,
  );
  fireEvent.click(
    await screen.findByRole('button', { name: rounds ? /^Round 1, / : /^Interval 1, / }),
  );
  return { core, rowId: item.id, pieceId: piece.id, dialog: screen.getByRole('dialog') };
}

const box = (dialog: HTMLElement, name: string): HTMLInputElement =>
  within(dialog).getByLabelText(name) as HTMLInputElement;

const type = (dialog: HTMLElement, name: string, value: string): void => {
  fireEvent.input(box(dialog, name), { target: { value } });
};

const saveButton = (dialog: HTMLElement): HTMLButtonElement =>
  within(dialog).getByRole('button', { name: 'Save' }) as HTMLButtonElement;

describe('editing a cardio piece', () => {
  afterEach(cleanup);

  it("opens with the piece's values", async () => {
    const { dialog } = await open(['speed', 'incline']);
    expect(
      ['Min', 'Sec', 'Miles', 'Speed', 'Incline', 'Effort'].map((n) => box(dialog, n).value),
    ).toEqual(['2', '30', '0.15', '3.5', '2', '4']);
    expect(within(dialog).queryByLabelText('Level')).toBeNull();
  });

  it('has no Miles box for a round, and Effort only with the setting or a rating', async () => {
    const none = { speed: null, incline: null, distance: null };
    const plain = await open([], { ...none, effort: null }, { rate: false });
    expect(box(plain.dialog, 'Min').value).toBe('2');
    expect(within(plain.dialog).queryByLabelText('Miles')).toBeNull();
    expect(within(plain.dialog).queryByLabelText('Effort')).toBeNull();
    cleanup();
    const rated = await open([], { ...none, effort: 6 }, { rate: false });
    expect(box(rated.dialog, 'Effort').value).toBe('6');
    cleanup();
    const on = await open([], { ...none, effort: null }, { rate: true });
    expect(await within(on.dialog).findByLabelText('Effort')).toBeTruthy();
  });

  it('saves only what changed', async () => {
    const { core, rowId, pieceId, dialog } = await open(['speed', 'incline']);
    const editPiece = vi.spyOn(core.workouts, 'editPiece');
    type(dialog, 'Effort', '7');
    fireEvent.click(saveButton(dialog));
    expect(editPiece).toHaveBeenCalledWith(rowId, pieceId, { effort: 7 });
    await screen.findByRole('button', { name: /effort 7$/ });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('writes nothing when nothing changed, or on Cancel', async () => {
    const { core, dialog } = await open(['speed', 'incline']);
    const editPiece = vi.spyOn(core.workouts, 'editPiece');
    fireEvent.click(saveButton(dialog));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /^Interval 1, / }));
    const again = screen.getByRole('dialog');
    type(again, 'Effort', '9');
    fireEvent.click(within(again).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(editPiece).not.toHaveBeenCalled();
  });

  it('disables Save at 0:00 and with incline 41', async () => {
    const { dialog } = await open(['speed', 'incline']);
    type(dialog, 'Incline', '41');
    await waitFor(() => expect(saveButton(dialog).disabled).toBe(true));
    type(dialog, 'Incline', '2');
    await waitFor(() => expect(saveButton(dialog).disabled).toBe(false));
    type(dialog, 'Min', '0');
    type(dialog, 'Sec', '0');
    await waitFor(() => expect(saveButton(dialog).disabled).toBe(true));
  });

  it('deletes only after Yes', async () => {
    const { core, rowId, pieceId, dialog } = await open(['speed', 'incline']);
    const deletePiece = vi.spyOn(core.workouts, 'deletePiece');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    const question = await screen.findByRole('dialog', { name: 'Delete this interval?' });
    fireEvent.click(within(question).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Delete this interval?' })).toBeNull(),
    );
    expect(deletePiece).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    const asked = await screen.findByRole('dialog', { name: 'Delete this interval?' });
    fireEvent.click(within(asked).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(deletePiece).toHaveBeenCalledWith(rowId, pieceId));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Interval/ })).toBeNull());
  });

  it('shows a stored speed even when the exercise lists only Level', async () => {
    const { dialog } = await open(['level'], { incline: null });
    expect(box(dialog, 'Speed').value).toBe('3.5');
    expect(box(dialog, 'Level').value).toBe('');
    expect(within(dialog).queryByLabelText('Incline')).toBeNull();
  });
});

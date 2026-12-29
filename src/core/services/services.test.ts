import { beforeEach, describe, expect, it } from 'vitest';
import { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { activeMs, isReopened } from '../model/pauses';
import type { Exercise, Routine } from '../model/types';
import {
  BuiltinExerciseLocked,
  ActiveWorkoutExists,
  NotFoundError,
  SwapNotAllowed,
  ValidationError,
  WorkoutNotInProgress,
} from './errors';
import { createExerciseService } from './exerciseService';
import { createSettingsService } from './settingsService';
import { createMemoryRepository } from './testRepo';
import { createWorkoutService } from './workoutService';

const TIME = new Date('2026-11-30T14:00:00.000Z');

function setup() {
  const { repo, state, hooks } = createMemoryRepository();
  const events = new EventBus<CoreEvents>();
  const log: Array<[string, unknown]> = [];
  for (const name of [
    'workout.started',
    'workout.begun',
    'workout.finished',
    'workout.paused',
    'workout.unpaused',
    'workout.reopened',
    'workout.discarded',
    'workout.edited',
    'workout.deleted',
    'workoutExercise.added',
    'workoutExercise.removed',
    'workoutExercise.swapped',
    'set.logged',
    'set.edited',
    'set.deleted',
    'piece.logged',
    'piece.edited',
    'piece.deleted',
    'cardioTimer.started',
    'cardioTimer.stopped',
    'exercise.changed',
  ] as const) {
    events.on(name, (p) => {
      log.push([name, p]);
    });
  }
  let now = TIME.getTime();
  const clock = () => new Date((now += 1000));
  const settings = createSettingsService(repo);
  const exercises = createExerciseService({ repository: repo, events, clock });
  const workouts = createWorkoutService({
    repository: repo,
    settings,
    events,
    clock,
    timeZone: () => 'America/New_York',
  });
  const names = () => log.map(([n]) => n);
  return { repo, state, hooks, exercises, workouts, settings, log, names };
}

const input = { weight: 135, reps: 8, rir: 2, kind: 'working' as const };

async function seedExercise(s: ReturnType<typeof setup>, name = 'Squat') {
  const ex = await s.exercises.createCustom({ name, equipment: 'barbell', primaryMuscle: 'quads' });
  s.log.length = 0;
  return ex;
}

describe('exerciseService', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('creates a custom exercise and fires exercise.changed once', async () => {
    const ex = await s.exercises.createCustom({
      name: '  Cable Fly ',
      equipment: 'cable',
      primaryMuscle: 'chest',
    });
    expect(ex.name).toBe('Cable Fly');
    expect(ex.source).toBe('custom');
    expect(s.log).toEqual([['exercise.changed', { exerciseId: ex.id }]]);
  });

  it('rejects empty and over-long names', async () => {
    await expect(
      s.exercises.createCustom({ name: '   ', equipment: 'cable', primaryMuscle: 'chest' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      s.exercises.createCustom({
        name: 'x'.repeat(81),
        equipment: 'cable',
        primaryMuscle: 'chest',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(s.log).toEqual([]);
  });

  it('refuses a duplicate name on create and rename, ignoring case, spacing, archived and built-in', async () => {
    const a = await seedExercise(s, 'Cable Fly');
    const b = await seedExercise(s, 'Other');
    const dup = (name: string) => ({
      name,
      equipment: 'cable' as const,
      primaryMuscle: 'chest' as const,
    });
    await expect(s.exercises.createCustom(dup('  cable   FLY '))).rejects.toThrow(
      'You already have an exercise with this name.',
    );
    await expect(s.exercises.editCustom(b.id, { name: 'cable fly' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    // archived exercises still count
    await s.exercises.archive(a.id);
    await expect(s.exercises.createCustom(dup('Cable Fly'))).rejects.toBeInstanceOf(
      ValidationError,
    );
    // built-in names count too
    await s.repo.putExercise({
      ...a,
      id: 'builtin-1',
      name: 'Bench Press (Barbell)',
      source: 'builtin',
      archived: false,
    });
    await expect(s.exercises.createCustom(dup('bench press (barbell)'))).rejects.toBeInstanceOf(
      ValidationError,
    );
    // keeping its own name (even with different case) still saves
    const kept = await s.exercises.editCustom(b.id, { name: 'Other', notes: 'ok' });
    expect(kept.notes).toBe('ok');
    const recased = await s.exercises.editCustom(b.id, { name: 'OTHER' });
    expect(recased.name).toBe('OTHER');
  });

  it('capitalizes custom names on save but never rewrites a stored name', async () => {
    const dup = (name: string) => ({
      name,
      equipment: 'cable' as const,
      primaryMuscle: 'chest' as const,
    });
    const made = await s.exercises.createCustom(dup('cable fly'));
    expect(made.name).toBe('Cable Fly');
    await s.repo.putExercise({
      ...made,
      id: 'builtin-2',
      name: 'Bench Press (Barbell)',
      source: 'builtin',
    });
    await expect(s.exercises.createCustom(dup('bench press (barbell)'))).rejects.toBeInstanceOf(
      ValidationError,
    );
    const renamed = await s.exercises.editCustom(made.id, { name: 'row (one)' });
    expect(renamed.name).toBe('Row (One)');
    // a name saved before this fix stays as stored when only other fields change
    const old = { ...made, id: 'old-row', name: 'old row' };
    await s.repo.putExercise(old);
    const notesOnly = await s.exercises.editCustom(old.id, { name: 'old row', notes: 'hi' });
    expect(notesOnly.name).toBe('old row');
    // a duplicate saved before 37b can still have its capitals fixed
    const twin = { ...made, id: 'twin', name: 'row (one)' };
    await s.repo.putExercise(twin);
    const fixed = await s.exercises.editCustom(twin.id, { name: 'Row (One)' });
    expect(fixed.name).toBe('Row (One)');
  });

  it('hides archived exercises from the picker list but can show them', async () => {
    const a = await seedExercise(s, 'A');
    await seedExercise(s, 'B');
    await s.exercises.archive(a.id);
    expect((await s.exercises.list()).map((e) => e.name)).toEqual(['B']);
    expect((await s.exercises.list({ includeArchived: true })).map((e) => e.name)).toEqual([
      'A',
      'B',
    ]);
    await s.exercises.unarchive(a.id);
    expect((await s.exercises.list()).map((e) => e.name)).toEqual(['A', 'B']);
  });

  it('edits custom exercises but not built-in ones, which can still be archived', async () => {
    const builtin: Exercise = {
      id: 'b1',
      name: 'Bench Press (Barbell)',
      equipment: 'barbell',
      primaryMuscle: 'chest',
      secondaryMuscles: [],
      source: 'builtin',
      builtinKey: 'bench-press-barbell',
      archived: false,
      createdAt: TIME.toISOString(),
      updatedAt: TIME.toISOString(),
    };
    await s.repo.putExercise(builtin);
    await expect(s.exercises.editCustom('b1', { name: 'Mine' })).rejects.toBeInstanceOf(
      BuiltinExerciseLocked,
    );
    expect((await s.exercises.archive('b1')).archived).toBe(true);
    const custom = await seedExercise(s);
    const edited = await s.exercises.editCustom(custom.id, { name: 'Front Squat' });
    expect(edited.name).toBe('Front Squat');
    expect(s.names()).toEqual(['exercise.changed']);
  });

  it('stores each and unilateral, and drops the keys when the defaults are passed', async () => {
    const ex = await s.exercises.createCustom({
      name: 'Plate Press',
      equipment: 'machine',
      primaryMuscle: 'chest',
      weightMeans: 'each',
      sides: 'unilateral',
    });
    expect(ex.weightMeans).toBe('each');
    expect(ex.sides).toBe('unilateral');
    const plain = await s.exercises.createCustom({
      name: 'Plain',
      equipment: 'machine',
      primaryMuscle: 'chest',
      weightMeans: 'total',
      sides: 'bilateral',
    });
    expect('weightMeans' in plain).toBe(false);
    expect('sides' in plain).toBe(false);
    const edited = await s.exercises.editCustom(ex.id, { weightMeans: 'total' });
    expect('weightMeans' in edited).toBe(false);
    expect(edited.sides).toBe('unilateral');
    const cleared = await s.exercises.editCustom(ex.id, { sides: 'bilateral' });
    expect('sides' in cleared).toBe(false);
    const again = await s.exercises.editCustom(ex.id, { weightMeans: 'each', sides: 'unilateral' });
    expect(again).toMatchObject({ weightMeans: 'each', sides: 'unilateral' });
  });

  it('rejects any other weightMeans or sides value', async () => {
    const base = { name: 'Bad', equipment: 'cable' as const, primaryMuscle: 'chest' as const };
    await expect(
      s.exercises.createCustom({ ...base, weightMeans: 'both' as never }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      s.exercises.createCustom({ ...base, sides: 'left' as never }),
    ).rejects.toBeInstanceOf(ValidationError);
    const ex = await seedExercise(s);
    await expect(
      s.exercises.editCustom(ex.id, { weightMeans: 'x' as never }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(s.exercises.editCustom(ex.id, { sides: 'x' as never })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  const boxing = {
    name: 'Boxing',
    equipment: 'other' as const,
    primaryMuscle: 'full_body' as const,
    type: 'cardio' as const,
  };

  it('stores a cardio exercise with its settings and without loading fields', async () => {
    const ex = await s.exercises.createCustom({
      ...boxing,
      cardioSettings: ['level'],
      weightMeans: 'each',
      sides: 'unilateral',
    });
    expect(ex).toMatchObject({ type: 'cardio', cardioSettings: ['level'] });
    expect(ex).not.toHaveProperty('weightMeans');
    expect(ex).not.toHaveProperty('sides');
    const edited = await s.exercises.editCustom(ex.id, { weightMeans: 'each' });
    expect(edited).not.toHaveProperty('weightMeans');
  });

  it('does not store type or settings keys that have nothing to say', async () => {
    const jog = await s.exercises.createCustom({ ...boxing, cardioSettings: [] });
    expect(jog).not.toHaveProperty('cardioSettings');
    const lift = await s.exercises.createCustom({ ...boxing, name: 'Lift', type: 'strength' });
    expect(lift).not.toHaveProperty('type');
  });

  it('refuses cardio settings on a strength exercise', async () => {
    await expect(
      s.exercises.createCustom({ ...boxing, type: 'strength', cardioSettings: ['level'] }),
    ).rejects.toBeInstanceOf(ValidationError);
    const lift = await seedExercise(s);
    await expect(
      s.exercises.editCustom(lift.id, { cardioSettings: ['speed'] }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('refuses changing the type', async () => {
    const ex = await s.exercises.createCustom(boxing);
    await expect(s.exercises.editCustom(ex.id, { type: 'strength' })).rejects.toThrow(
      "An exercise's type is set when it is made",
    );
    const lift = await seedExercise(s);
    await expect(s.exercises.editCustom(lift.id, { type: 'cardio' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect((await s.exercises.editCustom(ex.id, { type: 'cardio' })).type).toBe('cardio');
  });

  it('changes and clears cardio settings, refusing duplicates', async () => {
    const ex = await s.exercises.createCustom({ ...boxing, cardioSettings: ['level', 'speed'] });
    expect(ex.cardioSettings).toEqual(['level', 'speed']);
    await expect(
      s.exercises.editCustom(ex.id, { cardioSettings: ['speed', 'speed'] }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      s.exercises.createCustom({ ...boxing, name: 'Two', cardioSettings: ['level', 'level'] }),
    ).rejects.toBeInstanceOf(ValidationError);
    const cleared = await s.exercises.editCustom(ex.id, { cardioSettings: [] });
    expect(cleared).not.toHaveProperty('cardioSettings');
  });

  it('still refuses to edit loading on a built-in', async () => {
    await s.repo.putExercise({
      id: 'b2',
      name: 'Curl (Dumbbell)',
      equipment: 'dumbbell',
      primaryMuscle: 'biceps',
      secondaryMuscles: [],
      source: 'builtin',
      builtinKey: 'curl-dumbbell',
      archived: false,
      createdAt: TIME.toISOString(),
      updatedAt: TIME.toISOString(),
    });
    await expect(s.exercises.editCustom('b2', { weightMeans: 'each' })).rejects.toBeInstanceOf(
      BuiltinExerciseLocked,
    );
  });
});

describe('workoutService', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('allows only one active workout and fires workout.started once', async () => {
    const w = await s.workouts.startWorkout();
    expect(w.localDate).toBe('2026-11-30');
    expect(w.timeZone).toBe('America/New_York');
    expect(s.log).toEqual([
      ['workout.started', { workoutId: w.id, routineId: null, at: w.startedAt }],
    ]);
    await expect(s.workouts.startWorkout()).rejects.toBeInstanceOf(ActiveWorkoutExists);
    expect(s.names()).toEqual(['workout.started']);
    expect(await s.workouts.getActive()).toMatchObject({ id: w.id });
  });

  it('adds exercises at the end or after another, keeping order gap-free', async () => {
    const a = await seedExercise(s, 'A');
    const b = await seedExercise(s, 'B');
    const c = await seedExercise(s, 'C');
    const w = await s.workouts.startWorkout();
    const wa = await s.workouts.addExercise(w.id, a.id);
    const wb = await s.workouts.addExercise(w.id, b.id);
    const wc = await s.workouts.addExercise(w.id, c.id, { afterWorkoutExerciseId: wa.id });
    const rows = await s.repo.listWorkoutExercises(w.id);
    expect(rows.map((r) => r.id)).toEqual([wa.id, wc.id, wb.id]);
    expect(rows.map((r) => r.order)).toEqual([0, 1, 2]);
    expect(s.names().filter((n) => n === 'workoutExercise.added')).toHaveLength(3);
    await s.workouts.moveExercise(wb.id, 'up');
    expect((await s.repo.listWorkoutExercises(w.id)).map((r) => r.id)).toEqual([
      wa.id,
      wb.id,
      wc.id,
    ]);
    await s.workouts.moveExercise(wa.id, 'up'); // already first: nothing changes
    await s.workouts.removeExercise(wb.id);
    const left = await s.repo.listWorkoutExercises(w.id);
    expect(left.map((r) => [r.id, r.order])).toEqual([
      [wa.id, 0],
      [wc.id, 1],
    ]);
    expect(s.log.at(-1)).toEqual([
      'workoutExercise.removed',
      { workoutId: w.id, workoutExerciseId: wb.id },
    ]);
  });

  it('logs sets with computed fields, in order, and keeps order gap-free after deletes', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.beginWorkout(w.id);
    s.log.length = 0;
    const s1 = await s.workouts.logSet(we.id, input);
    const s2 = await s.workouts.logSet(we.id, { ...input, weight: 140 });
    const s3 = await s.workouts.logSet(we.id, { ...input, weight: 145, kind: 'warmup' });
    expect([s1.order, s2.order, s3.order]).toEqual([0, 1, 2]);
    expect(s1).toMatchObject({ exerciseId: ex.id, workoutId: w.id, weightUnit: 'lb' });
    expect(s1.createdAt).toBe(s1.completedAt);
    expect(s.names()).toEqual(['set.logged', 'set.logged', 'set.logged']);
    expect(s.log[0]![1]).toMatchObject({ restSeconds: 120 });

    await s.workouts.deleteSet(we.id, s1.id);
    const rest = await s.repo.listSets({ workoutExerciseId: we.id });
    expect(rest.map((x) => [x.id, x.order])).toEqual([
      [s2.id, 0],
      [s3.id, 1],
    ]);
    expect((await s.workouts.logSet(we.id, input)).order).toBe(2);
    expect(s.log.filter(([n]) => n === 'set.deleted')).toEqual([['set.deleted', { set: s1 }]]);
  });

  it('uses the weight unit setting', async () => {
    await s.settings.set('weightUnit', 'kg');
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    expect((await s.workouts.logSet(we.id, input)).weightUnit).toBe('kg');
  });

  it('edits a set: updatedAt moves, createdAt never does, and the event has before and after', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    const set = await s.workouts.logSet(we.id, input);
    s.log.length = 0;
    const after = await s.workouts.editSet(we.id, set.id, { reps: 10, rir: null });
    expect(after).toMatchObject({ reps: 10, rir: null, createdAt: set.createdAt });
    expect(after.updatedAt).not.toBe(set.updatedAt);
    expect(s.log).toEqual([['set.edited', { before: set, after }]]);
  });

  it('validates sets, rest and names without writing or emitting', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    s.log.length = 0;
    for (const bad of [
      { ...input, weight: -1 },
      { ...input, weight: 2001 },
      { ...input, reps: 1.5 },
      { ...input, reps: 1000 },
      { ...input, rir: 11 },
      { ...input, rir: 1.5 },
    ]) {
      await expect(s.workouts.logSet(we.id, bad)).rejects.toBeInstanceOf(ValidationError);
    }
    const set = await s.workouts.logSet(we.id, input);
    s.log.length = 0;
    await expect(s.workouts.editSet(we.id, set.id, { weight: 5000 })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(s.workouts.setRestSeconds(we.id, -5)).rejects.toBeInstanceOf(ValidationError);
    await expect(s.workouts.renameWorkout(w.id, '  ')).rejects.toBeInstanceOf(ValidationError);
    expect(s.log).toEqual([]);
    expect(s.state.sets.size).toBe(1);
  });

  it('swaps an exercise only while it has no sets', async () => {
    const a = await seedExercise(s, 'A');
    const b = await seedExercise(s, 'B');
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, a.id);
    s.log.length = 0;
    const swapped = await s.workouts.swapExercise(we.id, b.id);
    expect(swapped.exerciseId).toBe(b.id);
    expect(s.log).toEqual([
      [
        'workoutExercise.swapped',
        { workoutId: w.id, workoutExerciseId: we.id, fromExerciseId: a.id, toExerciseId: b.id },
      ],
    ]);
    await s.workouts.logSet(we.id, input);
    s.log.length = 0;
    await expect(s.workouts.swapExercise(we.id, a.id)).rejects.toBeInstanceOf(SwapNotAllowed);
    expect(s.log).toEqual([]);
    expect((await s.repo.listWorkoutExercises(w.id))[0]!.exerciseId).toBe(b.id);
  });

  it('saves an exercise note trimmed, announces an edit only on a finished workout, and clears it when empty', async () => {
    const a = await seedExercise(s, 'A');
    const b = await seedExercise(s, 'B');
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, a.id);
    s.log.length = 0;
    await s.workouts.setExerciseNote(we.id, '  Seat at 4  ');
    expect((await s.repo.listWorkoutExercises(w.id))[0]!.notes).toBe('Seat at 4');
    expect(s.log).toEqual([]); // in progress: no workout.edited
    await s.workouts.swapExercise(we.id, b.id);
    expect((await s.repo.listWorkoutExercises(w.id))[0]!.notes).toBe('Seat at 4');
    await s.workouts.setExerciseNote(we.id, '   ');
    expect('notes' in (await s.repo.listWorkoutExercises(w.id))[0]!).toBe(false);
    await s.workouts.setExerciseNote(we.id, 'x');
    await s.workouts.setExerciseNote(we.id, '');
    expect('notes' in (await s.repo.listWorkoutExercises(w.id))[0]!).toBe(false);
    await s.workouts.logSet(we.id, input);
    await s.workouts.finishWorkout(w.id);
    s.log.length = 0;
    await s.workouts.setExerciseNote(we.id, 'Left shoulder twinged');
    expect(s.names()).toEqual(['workout.edited']);
    expect((await s.repo.listWorkoutExercises(w.id))[0]!.notes).toBe('Left shoulder twinged');
    await expect(s.workouts.setExerciseNote('nope', 'x')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('works out rest: exercise override, then routine item, then the setting', async () => {
    const ex = await seedExercise(s);
    const routine: Routine = {
      id: 'r1',
      name: 'Push',
      archived: false,
      createdAt: TIME.toISOString(),
      updatedAt: TIME.toISOString(),
      items: [{ id: 'ri1', exerciseId: ex.id, order: 0, restSeconds: 90 }],
    };
    await s.repo.putRoutine(routine);
    const w = await s.workouts.startWorkout();
    await s.repo.putWorkout({ ...w, routineId: 'r1' });
    const plain = await s.workouts.addExercise(w.id, ex.id);
    const fromRoutine = { ...(await s.workouts.addExercise(w.id, ex.id)), routineItemId: 'ri1' };
    await s.repo.putWorkoutExercise(fromRoutine);
    expect(await s.workouts.effectiveRestSeconds(plain.id)).toBe(120);
    expect(await s.workouts.effectiveRestSeconds(fromRoutine.id)).toBe(90);
    await s.workouts.setRestSeconds(fromRoutine.id, 45);
    expect(await s.workouts.effectiveRestSeconds(fromRoutine.id)).toBe(45);
    await s.workouts.setRestSeconds(fromRoutine.id, undefined);
    expect(await s.workouts.effectiveRestSeconds(fromRoutine.id)).toBe(90);
    await s.settings.set('defaultRestSeconds', 60);
    expect(await s.workouts.effectiveRestSeconds(plain.id)).toBe(60);
  });

  it('finishes, renames and discards, each firing once', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.logSet(we.id, input);
    s.log.length = 0;
    await s.workouts.renameWorkout(w.id, ' Leg Day ');
    expect(s.log).toEqual([]); // in progress: not an edit of a finished workout
    const done = await s.workouts.finishWorkout(w.id);
    expect(done).toMatchObject({ status: 'finished', name: 'Leg Day' });
    expect(done.finishedAt).not.toBeNull();
    expect(s.log).toEqual([['workout.finished', { workoutId: w.id, at: done.finishedAt }]]);
    s.log.length = 0;
    await s.workouts.renameWorkout(w.id, 'Legs');
    expect(s.names()).toEqual(['workout.edited']);

    const next = await s.workouts.startWorkout();
    s.log.length = 0;
    await s.workouts.discardWorkout(next.id);
    expect(s.log).toEqual([['workout.discarded', { workoutId: next.id }]]);
    expect(await s.workouts.getActive()).toBeUndefined();
  });

  it('finishes at a given time, but not before the start or in the future', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.logSet(we.id, input);
    s.log.length = 0;
    await expect(
      s.workouts.finishWorkout(w.id, { finishedAt: '2020-01-01T00:00:00.000Z' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      s.workouts.finishWorkout(w.id, { finishedAt: '2099-01-01T00:00:00.000Z' }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(s.log).toEqual([]);
    expect((await s.workouts.getActive())?.id).toBe(w.id);
    const at = new Date(Date.parse(w.startedAt) + 1500).toISOString();
    const done = await s.workouts.finishWorkout(w.id, { finishedAt: at });
    expect(done).toMatchObject({ status: 'finished', finishedAt: at });
    expect(s.log).toEqual([['workout.finished', { workoutId: w.id, at }]]);
  });

  describe('saving exercises in the order done', () => {
    const orderOf = async (workoutId: string) =>
      (await s.repo.listWorkoutExercises(workoutId))
        .sort((x, y) => x.order - y.order)
        .map((r) => r.id);

    async function threeExercises() {
      const created = await s.workouts.startWorkout();
      const w = await s.workouts.beginWorkout(created.id);
      const [a, b, c] = [
        await s.workouts.addExercise(w.id, (await seedExercise(s, 'A')).id),
        await s.workouts.addExercise(w.id, (await seedExercise(s, 'B')).id),
        await s.workouts.addExercise(w.id, (await seedExercise(s, 'C')).id),
      ] as const;
      await s.workouts.logSet(c.id, input);
      await s.workouts.logSet(a.id, input);
      await s.workouts.logSet(b.id, input);
      return { w, a, b, c };
    }

    it('keeps the planned order until Finish, then saves C, A, B', async () => {
      const { w, a, b, c } = await threeExercises();
      expect(await orderOf(w.id)).toEqual([a.id, b.id, c.id]);
      await s.workouts.finishWorkout(w.id);
      expect(await orderOf(w.id)).toEqual([c.id, a.id, b.id]);
    });

    it('does the same through finishedAt (the 12-hour path)', async () => {
      const { w, a, b, c } = await threeExercises();
      await s.workouts.finishWorkout(w.id, {
        finishedAt: new Date(Date.parse(w.startedAt) + 1000).toISOString(),
      });
      expect(await orderOf(w.id)).toEqual([c.id, a.id, b.id]);
    });

    it('changes no order when the finish fails', async () => {
      const { w, a, b, c } = await threeExercises();
      await expect(
        s.workouts.finishWorkout(w.id, { finishedAt: '2020-01-01T00:00:00.000Z' }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(await orderOf(w.id)).toEqual([a.id, b.id, c.id]);
      await s.workouts.finishWorkout(w.id);
      await expect(s.workouts.finishWorkout(w.id)).rejects.toThrow();
      expect(await orderOf(w.id)).toEqual([c.id, a.id, b.id]);
    });

    it('does not reorder when a finished workout is edited', async () => {
      const { w, a, b, c } = await threeExercises();
      await s.workouts.finishWorkout(w.id);
      await s.workouts.logSet(c.id, input);
      await s.workouts.logSet(a.id, input);
      expect(await orderOf(w.id)).toEqual([c.id, a.id, b.id]);
    });
  });

  it('announces edits to a finished workout', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    const set = await s.workouts.logSet(we.id, input);
    await s.workouts.finishWorkout(w.id);
    s.log.length = 0;
    await s.workouts.editSet(we.id, set.id, { weight: 150 });
    expect(s.names()).toEqual(['workout.edited', 'set.edited']);
  });

  it('emits nothing and keeps nothing when a write fails', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    s.log.length = 0;
    s.hooks.failPutSet = true;
    await expect(s.workouts.logSet(we.id, input)).rejects.toThrow('disk full');
    expect(s.log).toEqual([]);
    expect(s.state.sets.size).toBe(0);
  });

  it('sends events only after the data is stored', async () => {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    let seen = -1;
    const events = new EventBus<CoreEvents>();
    const svc = createWorkoutService({
      repository: s.repo,
      settings: s.settings,
      events,
      clock: () => TIME,
    });
    events.on('set.logged', async () => {
      seen = (await s.repo.listSets({ workoutExerciseId: we.id })).length;
    });
    await svc.logSet(we.id, input);
    expect(seen).toBe(1);
  });
});

describe('editing a finished workout', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  async function finishedWithSet() {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    const set = await s.workouts.logSet(we.id, input);
    const done = await s.workouts.finishWorkout(w.id);
    s.log.length = 0;
    return { w: done, we, set };
  }

  it("changes a finished workout's set and announces it", async () => {
    const { w, we, set } = await finishedWithSet();
    const after = await s.workouts.editSet(we.id, set.id, { weight: 140 });
    expect(after.weight).toBe(140);
    expect((await s.repo.listSets({ workoutExerciseId: we.id }))[0]?.weight).toBe(140);
    expect(s.names()).toContain('workout.edited');
    expect(s.names()).toContain('set.edited');
    expect((await s.repo.getWorkout(w.id))?.status).toBe('finished');
  });

  it('moves the start across a day, recomputes localDate and keeps the duration', async () => {
    const { w } = await finishedWithSet();
    expect(w.localDate).toBe('2026-11-30');
    const duration = Date.parse(w.finishedAt!) - Date.parse(w.startedAt);
    // 23:30 UTC on Nov 29 is 18:30 in New York, the 29th.
    const next = await s.workouts.editWorkout(w.id, { startedAt: '2026-11-29T23:30:00.000Z' });
    expect(next.localDate).toBe('2026-11-29');
    expect(next.startedAt).toBe('2026-11-29T23:30:00.000Z');
    expect(Date.parse(next.finishedAt!) - Date.parse(next.startedAt)).toBe(duration);
    // 03:30 UTC on Nov 30 is still the 29th (22:30) in New York.
    const later = await s.workouts.editWorkout(w.id, { startedAt: '2026-11-30T03:30:00.000Z' });
    expect(later.localDate).toBe('2026-11-29');
    const back = await s.workouts.editWorkout(w.id, { startedAt: '2026-11-30T05:30:00.000Z' });
    expect(back.localDate).toBe('2026-11-30');
    expect(s.names().filter((n) => n === 'workout.edited')).toHaveLength(3);
  });

  it('edits the name and notes, and clears notes when empty', async () => {
    const { w } = await finishedWithSet();
    const a = await s.workouts.editWorkout(w.id, { name: '  Leg day ', notes: ' felt good ' });
    expect(a.name).toBe('Leg day');
    expect(a.notes).toBe('felt good');
    const b = await s.workouts.editWorkout(w.id, { notes: '   ' });
    expect(b.notes).toBeUndefined();
    await expect(s.workouts.editWorkout(w.id, { name: '  ' })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('refuses a start in the future, a bad time, or a workout still in progress', async () => {
    const { w } = await finishedWithSet();
    await expect(
      s.workouts.editWorkout(w.id, { startedAt: '2027-01-01T00:00:00.000Z' }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(s.workouts.editWorkout(w.id, { startedAt: 'nope' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    s.log.length = 0;
    const live = await s.workouts.startWorkout();
    await expect(s.workouts.editWorkout(live.id, { notes: 'x' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(s.workouts.deleteWorkout(live.id)).rejects.toBeInstanceOf(ValidationError);
    expect(s.names()).not.toContain('workout.edited');
  });

  it('deletes a finished workout with its exercises and sets, and announces it', async () => {
    const { w } = await finishedWithSet();
    await s.workouts.deleteWorkout(w.id);
    expect(await s.repo.getWorkout(w.id)).toBeUndefined();
    expect(s.state.workoutExercises.size).toBe(0);
    expect(s.state.sets.size).toBe(0);
    expect(s.log).toEqual([['workout.deleted', { workoutId: w.id }]]);
    await expect(s.workouts.deleteWorkout(w.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('adds, moves and removes exercises in a finished workout', async () => {
    const { w, we } = await finishedWithSet();
    const b = await seedExercise(s, 'Bench');
    const added = await s.workouts.addExercise(w.id, b.id);
    await s.workouts.moveExercise(added.id, 'up');
    expect((await s.repo.listWorkoutExercises(w.id)).map((r) => r.id)).toEqual([added.id, we.id]);
    await s.workouts.removeExercise(we.id);
    expect(await s.repo.listWorkoutExercises(w.id)).toHaveLength(1);
    expect(s.names()).toContain('workout.edited');
  });
});

describe('pausing a workout', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  async function started() {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.beginWorkout(w.id);
    s.log.length = 0;
    return { w, we };
  }

  it('starts with no pauses', async () => {
    const { w } = await started();
    expect(w.pauses).toEqual([]);
  });

  it('pause then unpause saves one pause and emits both events', async () => {
    const { w } = await started();
    const paused = await s.workouts.pauseWorkout(w.id);
    expect(paused.pauses).toHaveLength(1);
    expect(paused.pauses[0]).toMatchObject({ endedAt: null, reason: 'paused' });
    const resumed = await s.workouts.unpauseWorkout(w.id);
    expect(resumed.pauses).toHaveLength(1);
    expect(resumed.pauses[0]!.endedAt).not.toBeNull();
    expect(Date.parse(resumed.pauses[0]!.endedAt!)).toBeGreaterThan(
      Date.parse(resumed.pauses[0]!.startedAt),
    );
    expect(s.names()).toEqual(['workout.paused', 'workout.unpaused']);
    expect((await s.repo.getWorkout(w.id))?.pauses).toEqual(resumed.pauses);
  });

  it('refuses to pause twice, to unpause when not paused, and to pause a finished workout', async () => {
    const { w } = await started();
    await expect(s.workouts.unpauseWorkout(w.id)).rejects.toBeInstanceOf(WorkoutNotInProgress);
    await s.workouts.pauseWorkout(w.id);
    await expect(s.workouts.pauseWorkout(w.id)).rejects.toBeInstanceOf(WorkoutNotInProgress);
    await s.workouts.finishWorkout(w.id);
    await expect(s.workouts.pauseWorkout(w.id)).rejects.toBeInstanceOf(WorkoutNotInProgress);
    await expect(s.workouts.unpauseWorkout(w.id)).rejects.toBeInstanceOf(WorkoutNotInProgress);
  });

  it("logging a set while paused ends the pause at the set's createdAt", async () => {
    const { w, we } = await started();
    await s.workouts.pauseWorkout(w.id);
    s.log.length = 0;
    const set = await s.workouts.logSet(we.id, input);
    const after = await s.repo.getWorkout(w.id);
    expect(after?.pauses).toHaveLength(1);
    expect(after?.pauses[0]!.endedAt).toBe(set.createdAt);
    expect(s.names()).toEqual(['set.logged', 'workout.unpaused']);
  });

  it('logging a set when not paused changes no pause and emits no unpause', async () => {
    const { w, we } = await started();
    await s.workouts.logSet(we.id, input);
    expect((await s.repo.getWorkout(w.id))?.pauses).toEqual([]);
    expect(s.names()).toEqual(['set.logged']);
  });

  it('Finish while paused closes the pause at the finish time', async () => {
    const { w } = await started();
    await s.workouts.pauseWorkout(w.id);
    const done = await s.workouts.finishWorkout(w.id);
    expect(done.pauses).toHaveLength(1);
    expect(done.pauses[0]!.endedAt).toBe(done.finishedAt);
  });

  it('Finish with an earlier finishedAt drops and cuts later pauses', async () => {
    const { w, we } = await started();
    const set = await s.workouts.logSet(we.id, input);
    await s.workouts.pauseWorkout(w.id);
    await s.workouts.unpauseWorkout(w.id);
    await s.workouts.pauseWorkout(w.id);
    const done = await s.workouts.finishWorkout(w.id, { finishedAt: set.completedAt });
    expect(done.pauses).toEqual([]);
  });

  it('moving the start keeps the workout time', async () => {
    const { w } = await started();
    await s.workouts.pauseWorkout(w.id);
    await s.workouts.unpauseWorkout(w.id);
    const done = await s.workouts.finishWorkout(w.id);
    const before = activeMs(done, Date.parse(done.finishedAt!));
    const moved = await s.workouts.editWorkout(w.id, { startedAt: '2026-11-29T10:00:00.000Z' });
    expect(Date.parse(moved.pauses[0]!.startedAt)).toBeGreaterThanOrEqual(
      Date.parse(moved.startedAt),
    );
    expect(activeMs(moved, Date.parse(moved.finishedAt!))).toBe(before);
  });
});

describe('rating a finished workout (fix 18e)', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  async function finished() {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.logSet(we.id, input);
    const done = await s.workouts.finishWorkout(w.id);
    s.log.length = 0;
    return done;
  }

  it('saves the number and the clock time, and announces it', async () => {
    const w = await finished();
    const rated = await s.workouts.editWorkout(w.id, { sessionEffort: 7 });
    expect(rated.sessionEffort).toBe(7);
    expect(Date.parse(rated.sessionEffortAt!)).toBeGreaterThan(Date.parse(w.finishedAt!));
    expect(await s.repo.getWorkout(w.id)).toEqual(rated);
    expect(s.names()).toEqual(['workout.edited']);
  });

  it('rating again replaces both, even with the same number', async () => {
    const w = await finished();
    const a = await s.workouts.editWorkout(w.id, { sessionEffort: 7 });
    const b = await s.workouts.editWorkout(w.id, { sessionEffort: 7 });
    expect(Date.parse(b.sessionEffortAt!)).toBeGreaterThan(Date.parse(a.sessionEffortAt!));
    const c = await s.workouts.editWorkout(w.id, { sessionEffort: 0 });
    expect(c.sessionEffort).toBe(0);
    expect(c.sessionEffortAt).not.toBe(a.sessionEffortAt);
  });

  it('null removes both keys', async () => {
    const w = await finished();
    await s.workouts.editWorkout(w.id, { sessionEffort: 5 });
    const cleared = await s.workouts.editWorkout(w.id, { sessionEffort: null });
    expect('sessionEffort' in cleared).toBe(false);
    expect('sessionEffortAt' in cleared).toBe(false);
  });

  it('refuses -1, 11, 7.5 and NaN', async () => {
    const w = await finished();
    for (const bad of [-1, 11, 7.5, Number.NaN]) {
      await expect(s.workouts.editWorkout(w.id, { sessionEffort: bad })).rejects.toBeInstanceOf(
        ValidationError,
      );
    }
    expect((await s.repo.getWorkout(w.id))?.sessionEffort).toBeUndefined();
  });

  it('refuses a workout still in progress', async () => {
    const w = await s.workouts.startWorkout();
    await expect(s.workouts.editWorkout(w.id, { sessionEffort: 5 })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('moving the start leaves the rating time alone', async () => {
    const w = await finished();
    const rated = await s.workouts.editWorkout(w.id, { sessionEffort: 6 });
    const moved = await s.workouts.editWorkout(w.id, { startedAt: '2026-11-29T23:30:00.000Z' });
    expect(moved.sessionEffort).toBe(6);
    expect(moved.sessionEffortAt).toBe(rated.sessionEffortAt);
  });

  it('resuming keeps the rating and its time', async () => {
    const w = await finished();
    const rated = await s.workouts.editWorkout(w.id, { sessionEffort: 6 });
    const back = await s.workouts.reopenWorkout(w.id);
    expect(back.sessionEffort).toBe(6);
    expect(back.sessionEffortAt).toBe(rated.sessionEffortAt);
  });
});

describe('resuming a finished workout', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  /** A workout with one set, finished one second later (the test clock moves 1 s per call). */
  async function finished() {
    const ex = await seedExercise(s);
    const w = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(w.id, ex.id);
    await s.workouts.logSet(we.id, input);
    const done = await s.workouts.finishWorkout(w.id);
    s.log.length = 0;
    return { w, we, done };
  }

  it('puts the workout back in progress with its sets and one reopened pause', async () => {
    const { w, we, done } = await finished();
    const back = await s.workouts.reopenWorkout(w.id);
    expect(back.status).toBe('in_progress');
    expect(back.finishedAt).toBeNull();
    expect(back.pauses).toHaveLength(1);
    expect(back.pauses[0]).toMatchObject({ startedAt: done.finishedAt, reason: 'reopened' });
    expect(Date.parse(back.pauses[0]!.endedAt!)).toBeGreaterThan(Date.parse(done.finishedAt!));
    expect(await s.repo.listSets({ workoutExerciseId: we.id })).toHaveLength(1);
    expect((await s.workouts.getActive())?.id).toBe(w.id);
    expect(s.names()).toEqual(['workout.reopened']);
  });

  it('refuses an in-progress workout, a second workout in progress and one finished long ago', async () => {
    const { w } = await finished();
    const other = await s.workouts.startWorkout();
    await expect(s.workouts.reopenWorkout(w.id)).rejects.toBeInstanceOf(ActiveWorkoutExists);
    await expect(s.workouts.reopenWorkout(other.id)).rejects.toBeInstanceOf(ValidationError);
    await s.workouts.discardWorkout(other.id);

    const { repo } = createMemoryRepository();
    let now = TIME.getTime();
    const events = new EventBus<CoreEvents>();
    const workouts = createWorkoutService({
      repository: repo,
      settings: createSettingsService(repo),
      events,
      clock: () => new Date(now),
      timeZone: () => 'America/New_York',
    });
    const old = await workouts.startWorkout();
    await workouts.beginWorkout(old.id);
    await workouts.finishWorkout(old.id);
    now += 12 * 60 * 60 * 1000 - 1000;
    await workouts.reopenWorkout(old.id);
    await workouts.finishWorkout(old.id);
    now += 12 * 60 * 60 * 1000;
    await expect(workouts.reopenWorkout(old.id)).rejects.toBeInstanceOf(ValidationError);
  });

  it('leaves the reopened gap out of the workout time at the second Finish', async () => {
    const { repo } = createMemoryRepository();
    let now = TIME.getTime();
    const workouts = createWorkoutService({
      repository: repo,
      settings: createSettingsService(repo),
      events: new EventBus<CoreEvents>(),
      clock: () => new Date(now),
      timeZone: () => 'America/New_York',
    });
    const w = await workouts.startWorkout();
    await workouts.beginWorkout(w.id);
    now += 30 * 60 * 1000;
    await workouts.finishWorkout(w.id); // 30 minutes
    now += 10 * 60 * 1000;
    await workouts.reopenWorkout(w.id); // 10 minutes away
    now += 20 * 60 * 1000;
    const second = await workouts.finishWorkout(w.id);
    expect(second.pauses).toHaveLength(1);
    expect(activeMs(second, Date.parse(second.finishedAt!))).toBe(50 * 60 * 1000);
    expect(isReopened(second)).toBe(true);
  });
});

describe('cardio pieces (task 44)', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  const block = {
    seconds: 1200,
    distance: 1.5,
    speed: 3,
    incline: 10,
    level: null,
    effort: 4,
  };

  async function start(type: 'cardio' | 'strength' = 'cardio') {
    const ex = await seedExercise(s, type === 'cardio' ? 'Treadmill walk' : 'Squat');
    if (type === 'cardio') await s.repo.putExercise({ ...ex, type: 'cardio' });
    const workout = await s.workouts.startWorkout();
    const we = await s.workouts.addExercise(workout.id, ex.id);
    s.log.length = 0;
    return { ex, workout, we };
  }

  const stored = async (workoutId: string) => (await s.repo.listWorkoutExercises(workoutId))[0]!;

  it('logs a block and then intervals', async () => {
    const { workout, we } = await start();
    await s.workouts.beginWorkout(workout.id);
    s.log.length = 0;
    const first = await s.workouts.logPiece(we.id, block);
    expect(first).toMatchObject({ ...block, order: 0, distanceUnit: 'mi' });
    expect(first.completedAt).toBe(first.createdAt);
    for (const seconds of [30, 60, 30]) {
      await s.workouts.logPiece(we.id, { ...block, seconds });
    }
    const pieces = (await stored(workout.id)).pieces;
    expect(pieces?.map((p) => [p.order, p.seconds])).toEqual([
      [0, 1200],
      [1, 30],
      [2, 60],
      [3, 30],
    ]);
    expect(s.names()).toEqual(Array(4).fill('piece.logged'));
    expect(s.log[0]?.[1]).toEqual({
      workoutId: workout.id,
      workoutExerciseId: we.id,
      piece: first,
    });
  });

  it.each([
    ['seconds', 0],
    ['seconds', 1.5],
    ['seconds', 86_401],
    ['distance', -1],
    ['distance', 1001],
    ['speed', -1],
    ['speed', 51],
    ['incline', -11],
    ['incline', 41],
    ['level', -1],
    ['level', 101],
    ['effort', -1],
    ['effort', 2.5],
    ['effort', 11],
  ])('refuses %s = %s and names the field', async (field, value) => {
    const { workout, we } = await start();
    await expect(s.workouts.logPiece(we.id, { ...block, [field]: value })).rejects.toThrow(
      new RegExp(`^${field} `),
    );
    expect((await stored(workout.id)).pieces).toBeUndefined();
    const piece = await s.workouts.logPiece(we.id, block);
    await expect(s.workouts.editPiece(we.id, piece.id, { [field]: value })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('refuses a piece on a strength exercise and a set on a cardio one', async () => {
    const strength = await start('strength');
    await expect(s.workouts.logPiece(strength.we.id, block)).rejects.toBeInstanceOf(
      ValidationError,
    );
    await s.workouts.discardWorkout(strength.workout.id);
    const cardio = await start();
    await expect(s.workouts.logSet(cardio.we.id, input)).rejects.toThrow(
      'Cardio exercises log time, not sets',
    );
    expect(await s.repo.listSets({ workoutExerciseId: cardio.we.id })).toEqual([]);
    expect(s.log).toEqual([]);
  });

  it('edits a piece, keeping createdAt and moving updatedAt', async () => {
    const { workout, we } = await start();
    const piece = await s.workouts.logPiece(we.id, block);
    s.log.length = 0;
    const after = await s.workouts.editPiece(we.id, piece.id, { seconds: 900, distance: null });
    expect(after).toMatchObject({ seconds: 900, distance: null, speed: 3 });
    expect(after.createdAt).toBe(piece.createdAt);
    expect(after.updatedAt > piece.updatedAt).toBe(true);
    expect((await stored(workout.id)).pieces).toEqual([after]);
    expect(s.names()).toEqual(['piece.edited']);
    await expect(s.workouts.editPiece(we.id, 'nope', {})).rejects.toBeInstanceOf(NotFoundError);
  });

  it('renumbers after a delete and removes the key with none left', async () => {
    const { workout, we } = await start();
    const a = await s.workouts.logPiece(we.id, block);
    const b = await s.workouts.logPiece(we.id, block);
    s.log.length = 0;
    await s.workouts.deletePiece(we.id, a.id);
    expect((await stored(workout.id)).pieces?.map((p) => [p.id, p.order])).toEqual([[b.id, 0]]);
    await s.workouts.deletePiece(we.id, b.id);
    expect(await stored(workout.id)).not.toHaveProperty('pieces');
    expect(s.names()).toEqual(['piece.deleted', 'piece.deleted']);
    await expect(s.workouts.deletePiece(we.id, b.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('repeats the last pieces with new ids, in order', async () => {
    const { workout, we } = await start();
    const a = await s.workouts.logPiece(we.id, { ...block, seconds: 30, effort: 8 });
    const b = await s.workouts.logPiece(we.id, { ...block, seconds: 90, effort: null });
    s.log.length = 0;
    const copies = await s.workouts.repeatPieces(we.id, 2);
    expect(copies.map((p) => [p.order, p.seconds, p.effort])).toEqual([
      [2, 30, 8],
      [3, 90, null],
    ]);
    expect(new Set([a.id, b.id, ...copies.map((p) => p.id)]).size).toBe(4);
    expect(copies[0]!.createdAt > b.createdAt).toBe(true);
    expect(copies[0]!.completedAt).toBe(copies[0]!.createdAt);
    expect((await stored(workout.id)).pieces).toHaveLength(4);
    expect(s.log.map(([n, p]) => [n, (p as CoreEvents['piece.logged']).piece.id])).toEqual([
      ['piece.logged', copies[0]!.id],
      ['piece.logged', copies[1]!.id],
    ]);
    for (const count of [0, 5, 1.5]) {
      await expect(s.workouts.repeatPieces(we.id, count)).rejects.toBeInstanceOf(ValidationError);
    }
  });

  it('allows a swap only while there are no pieces', async () => {
    const { we } = await start();
    const squat = await seedExercise(s);
    await s.workouts.swapExercise(we.id, squat.id);
    const walk = await s.exercises.createCustom({
      name: 'Bike',
      equipment: 'machine',
      primaryMuscle: 'full_body',
    });
    await s.repo.putExercise({ ...walk, type: 'cardio' });
    await s.workouts.swapExercise(we.id, walk.id);
    await s.workouts.logPiece(we.id, block);
    await expect(s.workouts.swapExercise(we.id, squat.id)).rejects.toBeInstanceOf(SwapNotAllowed);
  });

  it('also emits workout.edited on a finished workout', async () => {
    const { workout, we } = await start();
    await s.workouts.beginWorkout(workout.id);
    await s.workouts.finishWorkout(workout.id);
    s.log.length = 0;
    const piece = await s.workouts.logPiece(we.id, block);
    await s.workouts.editPiece(we.id, piece.id, { effort: 6 });
    await s.workouts.repeatPieces(we.id, 1);
    await s.workouts.deletePiece(we.id, piece.id);
    expect(s.names()).toEqual([
      'workout.edited',
      'piece.logged',
      'workout.edited',
      'piece.edited',
      'workout.edited',
      'piece.logged',
      'workout.edited',
      'piece.deleted',
    ]);
  });

  it('ends a pause when a piece is logged', async () => {
    const { workout, we } = await start();
    await s.workouts.beginWorkout(workout.id);
    await s.workouts.pauseWorkout(workout.id);
    s.log.length = 0;
    const piece = await s.workouts.logPiece(we.id, block);
    expect((await s.repo.getWorkout(workout.id))?.pauses[0]?.endedAt).toBe(piece.createdAt);
    expect(s.names()).toEqual(['piece.logged', 'workout.unpaused']);
  });

  it('logs several copies at once after the existing pieces (fix 43c)', async () => {
    const { workout, we } = await start();
    await s.workouts.beginWorkout(workout.id);
    const first = await s.workouts.logPiece(we.id, block);
    s.log.length = 0;
    const added = await s.workouts.logPieces(we.id, block, 3);
    expect(added.map((p) => p.order)).toEqual([1, 2, 3]);
    expect(new Set(added.map((p) => p.completedAt)).size).toBe(1);
    expect((await stored(workout.id)).pieces).toEqual([first, ...added]);
    expect(s.names()).toEqual(Array(3).fill('piece.logged'));
  });

  it('refuses a bad count and a strength exercise, changing nothing (fix 43c)', async () => {
    const { workout, we } = await start();
    for (const count of [0, 31, 1.5]) {
      await expect(s.workouts.logPieces(we.id, block, count)).rejects.toBeInstanceOf(
        ValidationError,
      );
    }
    expect((await stored(workout.id)).pieces).toBeUndefined();
    expect(s.log).toEqual([]);
    await s.workouts.discardWorkout(workout.id);
    const strength = await start('strength');
    await expect(s.workouts.logPieces(strength.we.id, block, 3)).rejects.toThrow(
      'Only cardio exercises log time',
    );
    expect(s.log).toEqual([]);
  });

  it('begins a not-started workout when several are logged (fix 43c)', async () => {
    const { workout, we } = await start();
    expect((await s.repo.getWorkout(workout.id))?.notStarted).toBe(true);
    await s.workouts.logPieces(we.id, block, 2);
    expect(await s.repo.getWorkout(workout.id)).not.toHaveProperty('notStarted');
    expect(s.names()).toEqual(['workout.begun', 'piece.logged', 'piece.logged']);
  });
});

describe('cardio timer (task 50)', () => {
  const extras = { distance: null, speed: 3, incline: null, level: null, effort: null };
  const T = Date.parse('2026-11-30T15:00:00.000Z');
  let now: number;
  let s: ReturnType<typeof setup>;
  let workouts: ReturnType<typeof createWorkoutService>;
  const advance = (seconds: number) => (now += seconds * 1000);
  const iso = () => new Date(now).toISOString();

  // A clock that moves only when a test says so, so times come out exact.
  beforeEach(() => {
    s = setup();
    now = T;
    const events = new EventBus<CoreEvents>();
    for (const name of [
      'piece.logged',
      'cardioTimer.started',
      'cardioTimer.stopped',
      'workout.paused',
      'workout.finished',
    ] as const) {
      events.on(name, (p) => void s.log.push([name, p]));
    }
    workouts = createWorkoutService({
      repository: s.repo,
      settings: s.settings,
      events,
      clock: () => new Date(now),
      timeZone: () => 'America/New_York',
    });
  });

  async function start() {
    const walk = await seedExercise(s, 'Treadmill walk');
    await s.repo.putExercise({ ...walk, type: 'cardio' });
    const squat = await seedExercise(s);
    const workout = await workouts.startWorkout();
    const we = await workouts.addExercise(workout.id, walk.id);
    const lift = await workouts.addExercise(workout.id, squat.id);
    s.log.length = 0;
    return { walk, squat, workout, we, lift };
  }

  const stored = async (workoutId: string, id: string) =>
    (await s.repo.listWorkoutExercises(workoutId)).find((x) => x.id === id)!;

  it('times a piece from Start to Stop', async () => {
    const { workout, we } = await start();
    await workouts.startCardioTimer(we.id);
    const startedAt = iso();
    expect((await stored(workout.id, we.id)).timerStartedAt).toBe(startedAt);
    advance(95.4);
    const piece = await workouts.stopCardioTimer(we.id, extras);
    expect(piece).toMatchObject({ ...extras, seconds: 95, startedAt, completedAt: iso() });
    expect(Date.parse(piece.completedAt) - Date.parse(startedAt)).toBe(95_400);
    const row = await stored(workout.id, we.id);
    expect(row).not.toHaveProperty('timerStartedAt');
    expect(row.pieces).toEqual([piece]);
    expect(s.names()).toEqual(['cardioTimer.started', 'piece.logged', 'cardioTimer.stopped']);
  });

  it('starts the next piece at the same moment with Next', async () => {
    const { workout, we } = await start();
    await workouts.startCardioTimer(we.id);
    advance(30);
    const first = await workouts.stopCardioTimer(we.id, extras, { next: true });
    expect((await stored(workout.id, we.id)).timerStartedAt).toBe(first.completedAt);
    expect(s.log[s.log.length - 1]?.[1]).toMatchObject({ next: true });
    advance(60);
    const second = await workouts.stopCardioTimer(we.id, extras);
    expect(second).toMatchObject({ order: 1, seconds: 60, startedAt: first.completedAt });
  });

  it('logs at least one second, and refuses bad extras or a Stop with no timer', async () => {
    const { we } = await start();
    await expect(workouts.stopCardioTimer(we.id, extras)).rejects.toBeInstanceOf(ValidationError);
    await expect(workouts.cancelCardioTimer(we.id)).rejects.toBeInstanceOf(ValidationError);
    await workouts.startCardioTimer(we.id);
    await expect(workouts.stopCardioTimer(we.id, { ...extras, speed: 99 })).rejects.toThrow(
      /^speed /,
    );
    expect((await workouts.stopCardioTimer(we.id, extras)).seconds).toBe(1);
  });

  it('refuses a second timer, a strength exercise, a pause and a finished workout', async () => {
    const { walk, workout, we, lift } = await start();
    const other = await workouts.addExercise(workout.id, walk.id);
    await expect(workouts.startCardioTimer(lift.id)).rejects.toBeInstanceOf(ValidationError);
    await workouts.startCardioTimer(we.id);
    await expect(workouts.startCardioTimer(we.id)).rejects.toBeInstanceOf(ValidationError);
    await expect(workouts.startCardioTimer(other.id)).rejects.toBeInstanceOf(ValidationError);
    await workouts.cancelCardioTimer(we.id);
    await workouts.pauseWorkout(workout.id);
    await expect(workouts.startCardioTimer(we.id)).rejects.toBeInstanceOf(ValidationError);
    await workouts.finishWorkout(workout.id);
    await expect(workouts.startCardioTimer(we.id)).rejects.toBeInstanceOf(ValidationError);
  });

  it('cancels without logging', async () => {
    const { workout, we } = await start();
    await workouts.startCardioTimer(we.id);
    advance(20);
    await workouts.cancelCardioTimer(we.id);
    const row = await stored(workout.id, we.id);
    expect(row).not.toHaveProperty('timerStartedAt');
    expect(row).not.toHaveProperty('pieces');
    expect(s.names()).toEqual(['cardioTimer.started', 'cardioTimer.stopped']);
    expect(s.log[1]?.[1]).toMatchObject({ next: false });
  });

  it('stops and logs the timer on pause', async () => {
    const { workout, we } = await start();
    await workouts.startCardioTimer(we.id);
    advance(40);
    await workouts.pauseWorkout(workout.id);
    const row = await stored(workout.id, we.id);
    expect(row).not.toHaveProperty('timerStartedAt');
    expect(row.pieces?.[0]).toMatchObject({ seconds: 40, completedAt: iso(), speed: null });
    expect(s.names()).toEqual([
      'cardioTimer.started',
      'piece.logged',
      'cardioTimer.stopped',
      'workout.paused',
    ]);
  });

  it('stops and logs the timer on an ordinary finish, keeping the order done', async () => {
    const { workout, we, lift } = await start();
    await workouts.moveExercise(we.id, 'down'); // planned second, but the only one done
    await workouts.startCardioTimer(we.id);
    advance(50);
    await workouts.finishWorkout(workout.id);
    const row = await stored(workout.id, we.id);
    expect(row).not.toHaveProperty('timerStartedAt');
    expect(row.order).toBe(0);
    expect((await stored(workout.id, lift.id)).order).toBe(1);
    expect(row.pieces?.[0]).toMatchObject({ seconds: 50, completedAt: iso() });
    expect(s.names()).toEqual([
      'cardioTimer.started',
      'piece.logged',
      'cardioTimer.stopped',
      'workout.finished',
    ]);
  });

  it('cancels the timer on a finish with an earlier time', async () => {
    const { workout, we } = await start();
    advance(60);
    const earlier = iso();
    await workouts.startCardioTimer(we.id);
    advance(13 * 3600);
    await workouts.finishWorkout(workout.id, { finishedAt: earlier });
    const row = await stored(workout.id, we.id);
    expect(row).not.toHaveProperty('timerStartedAt');
    expect(row).not.toHaveProperty('pieces');
    expect(s.names()).toEqual(['cardioTimer.started', 'cardioTimer.stopped', 'workout.finished']);
  });

  it('refuses a swap while the timer runs', async () => {
    const { squat, we } = await start();
    await workouts.startCardioTimer(we.id);
    await expect(workouts.swapExercise(we.id, squat.id)).rejects.toBeInstanceOf(SwapNotAllowed);
  });

  it('drops startedAt when a timed piece gets a new time, not on other edits', async () => {
    const { we } = await start();
    const timed = async () => {
      await workouts.startCardioTimer(we.id);
      advance(30);
      return workouts.stopCardioTimer(we.id, extras);
    };
    const a = await timed();
    const kept = await workouts.editPiece(we.id, a.id, { effort: 6, seconds: 30 });
    expect(kept.startedAt).toBe(a.startedAt);
    expect(await workouts.editPiece(we.id, a.id, { seconds: 45 })).not.toHaveProperty('startedAt');
    const b = await timed();
    const moved = await workouts.editPiece(we.id, b.id, { completedAt: new Date(T).toISOString() });
    expect(moved).not.toHaveProperty('startedAt');
    const c = await timed();
    const [copy] = await workouts.repeatPieces(we.id, 1);
    expect(c.startedAt).toBeDefined();
    expect(copy).not.toHaveProperty('startedAt');
  });
});

describe('workouts that wait to start (fix 18h)', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  const block = {
    seconds: 60,
    distance: null,
    speed: null,
    incline: null,
    level: null,
    effort: null,
  };

  /** A service on a clock the test moves by hand. */
  function manual(at: Date = TIME) {
    let now = at.getTime();
    const events = new EventBus<CoreEvents>();
    const seen: string[] = [];
    for (const name of [
      'workout.begun',
      'set.logged',
      'piece.logged',
      'cardioTimer.started',
    ] as const) {
      events.on(name, () => void seen.push(name));
    }
    const workouts = createWorkoutService({
      repository: s.repo,
      settings: s.settings,
      events,
      clock: () => new Date(now),
      timeZone: () => 'America/New_York',
    });
    return { workouts, seen, wait: (minutes: number) => (now += minutes * 60_000) };
  }

  async function seedCardio() {
    const walk = await s.exercises.createCustom({
      name: 'Walk',
      equipment: 'machine',
      primaryMuscle: 'full_body',
    });
    await s.repo.putExercise({ ...walk, type: 'cardio' });
    return walk;
  }

  it('a new workout is not started, from a routine too', async () => {
    const empty = await s.workouts.startWorkout();
    expect((await s.repo.getWorkout(empty.id))?.notStarted).toBe(true);
    await s.workouts.discardWorkout(empty.id);

    const ex = await seedExercise(s);
    const stamp = TIME.toISOString();
    await s.repo.putRoutine({
      id: 'r',
      name: 'Legs',
      items: [{ id: 'i', exerciseId: ex.id, order: 0 }],
      archived: false,
      createdAt: stamp,
      updatedAt: stamp,
    });
    const fromRoutine = await s.workouts.startWorkout({ routineId: 'r' });
    expect(fromRoutine.notStarted).toBe(true);
  });

  it('beginWorkout sets the start to now, once', async () => {
    const m = manual();
    const w = await m.workouts.startWorkout();
    m.wait(10);
    const begun = await m.workouts.beginWorkout(w.id);
    const now = new Date(TIME.getTime() + 10 * 60_000).toISOString();
    expect(begun).toMatchObject({ startedAt: now, updatedAt: now, localDate: '2026-11-30' });
    expect(await s.repo.getWorkout(w.id)).not.toHaveProperty('notStarted');
    await expect(m.workouts.beginWorkout(w.id)).rejects.toBeInstanceOf(ValidationError);
    expect(m.seen).toEqual(['workout.begun']);
  });

  it('takes the date from the moment it starts, not when it was made', async () => {
    const m = manual(new Date('2026-12-01T04:50:00.000Z')); // 11:50 PM in New York
    const w = await m.workouts.startWorkout();
    expect(w.localDate).toBe('2026-11-30');
    m.wait(20);
    expect((await m.workouts.beginWorkout(w.id)).localDate).toBe('2026-12-01');
  });

  it('the first set starts it, and a second set does not move the start', async () => {
    const m = manual();
    const ex = await seedExercise(s);
    const w = await m.workouts.startWorkout();
    const we = await m.workouts.addExercise(w.id, ex.id);
    m.wait(5);
    const set = await m.workouts.logSet(we.id, input);
    expect((await s.repo.getWorkout(w.id))?.startedAt).toBe(set.createdAt);
    expect(m.seen).toEqual(['workout.begun', 'set.logged']);
    m.wait(5);
    await m.workouts.logSet(we.id, input);
    expect((await s.repo.getWorkout(w.id))?.startedAt).toBe(set.createdAt);
    expect(m.seen).toEqual(['workout.begun', 'set.logged', 'set.logged']);
  });

  it('logPiece and startCardioTimer start it too', async () => {
    const walk = await seedCardio();
    for (const [start, event] of [
      ['piece', 'piece.logged'],
      ['timer', 'cardioTimer.started'],
    ] as const) {
      const m = manual();
      const w = await m.workouts.startWorkout();
      const we = await m.workouts.addExercise(w.id, walk.id);
      m.wait(5);
      if (start === 'piece') await m.workouts.logPiece(we.id, block);
      else await m.workouts.startCardioTimer(we.id);
      const saved = await s.repo.getWorkout(w.id);
      expect(saved).not.toHaveProperty('notStarted');
      expect(saved?.startedAt).toBe(new Date(TIME.getTime() + 5 * 60_000).toISOString());
      expect(m.seen).toEqual(['workout.begun', event]);
      await m.workouts.discardWorkout(w.id);
    }
  });

  it('repeatPieces starts it too', async () => {
    const m = manual();
    const walk = await seedCardio();
    const w = await m.workouts.startWorkout();
    const we = await m.workouts.addExercise(w.id, walk.id);
    await m.workouts.logPiece(we.id, block);
    // Logging already starts it, so put it back to waiting with its piece to reach repeatPieces.
    const logged = (await s.repo.getWorkout(w.id))!;
    await s.repo.putWorkout({ ...logged, notStarted: true });
    m.seen.length = 0;
    m.wait(5);
    const [again] = await m.workouts.repeatPieces(we.id, 1);
    expect((await s.repo.getWorkout(w.id))?.startedAt).toBe(again!.createdAt);
    expect(m.seen).toEqual(['workout.begun', 'piece.logged']);
  });

  it('refuses pause, finish and edit before the start', async () => {
    const w = await s.workouts.startWorkout();
    await expect(s.workouts.pauseWorkout(w.id)).rejects.toThrow(
      'Start the workout before pausing it',
    );
    for (const opts of [undefined, { finishedAt: w.startedAt }]) {
      await expect(s.workouts.finishWorkout(w.id, opts)).rejects.toThrow(
        'Start the workout before finishing it',
      );
    }
    await expect(s.workouts.editWorkout(w.id, { notes: 'x' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await s.repo.getWorkout(w.id)).toEqual(w);
    await s.workouts.discardWorkout(w.id);
    expect(await s.repo.getWorkout(w.id)).toBeUndefined();
  });

  it('changing the exercises does not start the clock', async () => {
    const a = await seedExercise(s, 'A');
    const b = await seedExercise(s, 'B');
    const c = await seedExercise(s, 'C');
    const w = await s.workouts.startWorkout();
    const first = await s.workouts.addExercise(w.id, a.id);
    const second = await s.workouts.addExercise(w.id, b.id);
    await s.workouts.moveExercise(second.id, 'up');
    await s.workouts.swapExercise(first.id, c.id);
    await s.workouts.removeExercise(second.id);
    expect((await s.repo.getWorkout(w.id))?.notStarted).toBe(true);
    expect(s.names()).not.toContain('workout.begun');
  });
});

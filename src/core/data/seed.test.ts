import { describe, expect, it } from 'vitest';
import type { Exercise } from '../model/types';
import { builtinExercises, seedExercises, type SeedRepository } from './seed';

/** A tiny in-memory stand-in for the repository (the core may not import Dexie). */
function fakeRepo() {
  const rows = new Map<string, Exercise>();
  const repo: SeedRepository & {
    getExerciseByBuiltinKey(key: string): Promise<Exercise | undefined>;
  } = {
    transaction: <T>(fn: () => Promise<T>) => fn(),
    listExercises: async () => [...rows.values()],
    putExercise: async (e) => {
      rows.set(e.id, { ...e });
    },
    getExerciseByBuiltinKey: async (key) => [...rows.values()].find((e) => e.builtinKey === key),
  };
  return repo;
}

function freshRepo() {
  return fakeRepo();
}

describe('seedExercises', () => {
  it('inserts every built-in exercise on an empty database', async () => {
    const repo = freshRepo();
    const added = await seedExercises(repo);
    expect(added).toBe(builtinExercises.length);
    const all = await repo.listExercises({ includeArchived: true });
    expect(all).toHaveLength(builtinExercises.length);
    expect(all.every((e) => e.source === 'builtin' && !e.archived && e.builtinKey)).toBe(true);
  });

  it('seeding twice leaves the same count and the same ids', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const first = await repo.listExercises({ includeArchived: true });
    const addedAgain = await seedExercises(repo);
    const second = await repo.listExercises({ includeArchived: true });
    expect(addedAgain).toBe(0);
    expect(second).toHaveLength(first.length);
    expect(new Set(second.map((e) => e.id))).toEqual(new Set(first.map((e) => e.id)));
  });

  it('keeps an archived built-in archived after reseeding', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const bench = await repo.getExerciseByBuiltinKey('bench-press-barbell');
    expect(bench).toBeDefined();
    await repo.putExercise({ ...bench!, archived: true });
    await seedExercises(repo);
    const after = await repo.getExerciseByBuiltinKey('bench-press-barbell');
    expect(after?.archived).toBe(true);
    expect(after?.id).toBe(bench!.id);
    expect(await repo.listExercises({ includeArchived: true })).toHaveLength(
      builtinExercises.length,
    );
  });

  it('stores the presets on a fresh seed', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const bench = await repo.getExerciseByBuiltinKey('bench-press-dumbbell');
    expect(bench?.weightMeans).toBe('each');
    expect(bench && 'sides' in bench).toBe(false);
    const row = await repo.getExerciseByBuiltinKey('one-arm-row-dumbbell');
    expect(row?.sides).toBe('unilateral');
    const barbell = await repo.getExerciseByBuiltinKey('bench-press-barbell');
    expect(barbell && ('weightMeans' in barbell || 'sides' in barbell)).toBe(false);
  });

  it('adds the presets to built-ins saved without them, and changes nothing else', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const bench = (await repo.getExerciseByBuiltinKey('bench-press-dumbbell'))!;
    const old = { ...bench, archived: true, updatedAt: '2026-01-01T00:00:00.000Z' };
    delete old.weightMeans;
    await repo.putExercise(old);
    expect(await seedExercises(repo)).toBe(0);
    const after = (await repo.getExerciseByBuiltinKey('bench-press-dumbbell'))!;
    expect(after.weightMeans).toBe('each');
    expect(after.archived).toBe(true);
    expect(after.id).toBe(bench.id);
    expect(after.updatedAt).not.toBe(old.updatedAt);
  });

  it('removes a field the list no longer has', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const barbell = (await repo.getExerciseByBuiltinKey('bench-press-barbell'))!;
    await repo.putExercise({ ...barbell, weightMeans: 'each', sides: 'unilateral' });
    await seedExercises(repo);
    const after = (await repo.getExerciseByBuiltinKey('bench-press-barbell'))!;
    expect('weightMeans' in after).toBe(false);
    expect('sides' in after).toBe(false);
  });

  it('a second seed writes nothing', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    let writes = 0;
    const put = repo.putExercise;
    repo.putExercise = async (e) => {
      writes += 1;
      await put(e);
    };
    await seedExercises(repo);
    expect(writes).toBe(0);
  });

  it('adds only the missing ones and leaves custom exercises alone', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const squat = await repo.getExerciseByBuiltinKey('back-squat-barbell');
    await repo.putExercise({ ...squat!, name: 'My Squat' });
    await repo.putExercise({
      id: 'custom-1',
      name: 'Zercher Squat',
      equipment: 'barbell',
      primaryMuscle: 'quads',
      secondaryMuscles: [],
      source: 'custom',
      archived: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(await seedExercises(repo)).toBe(0);
    expect((await repo.getExerciseByBuiltinKey('back-squat-barbell'))?.name).toBe('My Squat');
    expect(await repo.listExercises({ includeArchived: true })).toHaveLength(
      builtinExercises.length + 1,
    );
  });
});

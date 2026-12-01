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

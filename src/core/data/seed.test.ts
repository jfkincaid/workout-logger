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

  it('gives a fresh database the cardio built-ins with their fields', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const all = await repo.listExercises({ includeArchived: true });
    expect(all.filter((e) => e.type === 'cardio')).toHaveLength(12);
    const walk = await repo.getExerciseByBuiltinKey('walk-treadmill');
    expect(walk).toMatchObject({ type: 'cardio', cardioSettings: ['speed', 'incline'] });
    const outdoor = await repo.getExerciseByBuiltinKey('run-outdoor');
    expect(outdoor?.type).toBe('cardio');
    expect(outdoor && 'cardioSettings' in outdoor).toBe(false);
  });

  it('upgrades an older database without giving strength built-ins cardio fields', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    for (const e of await repo.listExercises({ includeArchived: true })) {
      if (e.type === undefined) continue;
      const old = { ...e };
      delete old.type;
      delete old.cardioSettings;
      await repo.putExercise(old);
    }
    let writes = 0;
    const put = repo.putExercise;
    repo.putExercise = async (e) => {
      writes += 1;
      await put(e);
    };
    await seedExercises(repo);
    expect(writes).toBe(12);
    const bench = await repo.getExerciseByBuiltinKey('bench-press-barbell');
    expect(bench && ('type' in bench || 'cardioSettings' in bench)).toBe(false);
  });

  it('puts hand-changed cardio settings back in line, then writes nothing', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const elliptical = (await repo.getExerciseByBuiltinKey('elliptical-machine'))!;
    await repo.putExercise({ ...elliptical, cardioSettings: ['incline', 'level'] });
    const outdoor = (await repo.getExerciseByBuiltinKey('walk-outdoor'))!;
    await repo.putExercise({ ...outdoor, cardioSettings: ['speed'] });
    await seedExercises(repo);
    const fixed = await repo.getExerciseByBuiltinKey('elliptical-machine');
    expect(fixed?.cardioSettings).toEqual(['level', 'incline']);
    const after = await repo.getExerciseByBuiltinKey('walk-outdoor');
    expect(after && 'cardioSettings' in after).toBe(false);
    let writes = 0;
    repo.putExercise = async () => {
      writes += 1;
    };
    await seedExercises(repo);
    expect(writes).toBe(0);
  });

  const BOXING = ['boxing-heavy-bag', 'boxing-pads', 'boxing-sparring', 'shadowboxing'];

  it('gives a fresh database the boxing built-ins, with no settings', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    for (const key of BOXING) {
      const e = await repo.getExerciseByBuiltinKey(key);
      expect(e?.type, key).toBe('cardio');
      expect(e && 'cardioSettings' in e, key).toBe(false);
      expect(e?.cardioStyle, key).toBe('rounds');
    }
  });

  it('adds only cardioStyle to boxing built-ins stored without it, then writes nothing', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    for (const key of BOXING) {
      const old = { ...(await repo.getExerciseByBuiltinKey(key))! };
      delete old.cardioStyle;
      old.archived = true;
      old.updatedAt = '2026-01-01T00:00:00.000Z';
      await repo.putExercise(old);
    }
    const before = await repo.listExercises({ includeArchived: true });
    let writes = 0;
    const put = repo.putExercise;
    repo.putExercise = async (e) => {
      writes += 1;
      await put(e);
    };
    expect(await seedExercises(repo)).toBe(0);
    expect(writes).toBe(4);
    const after = await repo.listExercises({ includeArchived: true });
    expect(after).toEqual(
      before.map((e) =>
        BOXING.includes(e.builtinKey!)
          ? { ...e, cardioStyle: 'rounds', updatedAt: expect.any(String) }
          : e,
      ),
    );
    await seedExercises(repo);
    expect(writes).toBe(4);
  });

  it('adds exactly the boxing built-ins to an older database', async () => {
    const repo = freshRepo();
    await seedExercises(repo);
    const before = (await repo.listExercises({ includeArchived: true })).filter(
      (e) => !BOXING.includes(e.builtinKey!),
    );
    const older = freshRepo();
    for (const e of before) await older.putExercise(e);
    expect(await seedExercises(older)).toBe(4);
    const after = await older.listExercises({ includeArchived: true });
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.slice(before.length).map((e) => e.builtinKey)).toEqual(BOXING);
  });

  it('leaves out a built-in whose name is taken, until that exercise is renamed', async () => {
    const repo = freshRepo();
    const mine: Exercise = {
      id: 'custom-1',
      name: '  boxing   (PADS) ',
      equipment: 'other',
      primaryMuscle: 'full_body',
      secondaryMuscles: [],
      source: 'custom',
      type: 'cardio',
      archived: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    await repo.putExercise(mine);
    expect(await seedExercises(repo)).toBe(builtinExercises.length - 1);
    expect(await repo.getExerciseByBuiltinKey('boxing-pads')).toBeUndefined();
    for (const key of BOXING.filter((k) => k !== 'boxing-pads')) {
      expect(await repo.getExerciseByBuiltinKey(key), key).toBeDefined();
    }

    await repo.putExercise({ ...mine, name: 'My Pads' });
    expect(await seedExercises(repo)).toBe(1);
    expect((await repo.getExerciseByBuiltinKey('boxing-pads'))?.name).toBe('Boxing (Pads)');

    let writes = 0;
    repo.putExercise = async () => {
      writes += 1;
    };
    expect(await seedExercises(repo)).toBe(0);
    expect(writes).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { createSettingsService } from '../services/settingsService';
import { createMemoryBackupRepo } from './__fixtures__/memoryBackupRepo';
import { makeFixture } from './__fixtures__/makeFixture';
import { createBackupService } from './backupService';
import { RestoreError } from './errors';
import v1File from './__fixtures__/backup-v1.json';
import v2File from './__fixtures__/backup-v2.json';
import v3File from './__fixtures__/backup-v3.json';
import v4File from './__fixtures__/backup-v4.json';
import v5File from './__fixtures__/backup-v5.json';
import v6File from './__fixtures__/backup-v6.json';
import v7File from './__fixtures__/backup-v7.json';
import { migrateBackup, type RawBackup } from './migrate';
import { dataSnapshotSchema } from './format';
import { parseBackup } from './restore';

const clock = () => new Date('2026-06-15T12:00:00.000Z');

function setup(initial = makeFixture()) {
  const mem = createMemoryBackupRepo(initial);
  const events = new EventBus<CoreEvents>();
  const restored: string[] = [];
  events.on('data.restored', ({ at }) => void restored.push(at));
  const service = createBackupService({
    repository: mem.repo,
    settings: createSettingsService(mem.repo),
    events,
    clock,
    appVersion: '0.0.0',
  });
  return { mem, service, restored };
}

const fileOf = (text: string) => new File([text], 'backup.json');
const textOf = async (blob: Blob) => blob.text();

describe('export and round trip', () => {
  it('names the file by local date and pretty-prints with 2 spaces', async () => {
    const { service } = setup();
    const { name, blob } = await service.createBackupBlob();
    expect(name).toBe('workout-logger-backup-2026-06-15.json');
    expect(await textOf(blob)).toContain('\n  "format": "workout-logger-backup"');
  });

  it('sets lastBackupAt on export', async () => {
    const { service, mem } = setup();
    await service.createBackupBlob();
    expect(await mem.repo.getSetting('core.lastBackupAt')).toBe('2026-06-15T12:00:00.000Z');
  });

  it('export, restore into an empty database, export again: data is deep-equal', async () => {
    const first = setup();
    const { blob } = await first.service.createBackupBlob();
    const text = await textOf(blob);

    const second = setup(createEmpty());
    await second.service.restore(fileOf(text));
    const again = await second.service.createBackupBlob();
    const a = JSON.parse(text) as { data: unknown };
    const b = JSON.parse(await textOf(again.blob)) as { data: unknown };
    expect(b.data).toEqual(a.data);
    const fixture = makeFixture();
    expect(fixture.sets.some((s) => s.weightUnit === 'kg')).toBe(true);
    expect(fixture.pluginData).toHaveLength(2);
    expect(second.restored).toHaveLength(1);
  });
});

function createEmpty() {
  return {
    exercises: [],
    routines: [],
    workouts: [],
    workoutExercises: [],
    sets: [],
    settings: [],
    pluginData: [],
    pluginMeta: [],
  };
}

async function backupText(mutate?: (file: Record<string, unknown>) => void): Promise<string> {
  const { service } = setup();
  const file = JSON.parse(await textOf((await service.createBackupBlob()).blob)) as Record<
    string,
    unknown
  >;
  mutate?.(file);
  return JSON.stringify(file);
}

async function refusal(text: string): Promise<string> {
  try {
    parseBackup(text);
  } catch (error) {
    expect(error).toBeInstanceOf(RestoreError);
    return (error as Error).message;
  }
  throw new Error('should have been refused');
}

describe('refusing bad files', () => {
  it('bad JSON', async () => {
    expect(await refusal('{ nope')).toBe("This file isn't a Workout Logger backup.");
  });

  it('wrong or missing format', async () => {
    expect(await refusal(JSON.stringify({ format: 'other', schemaVersion: 1 }))).toBe(
      "This file isn't a Workout Logger backup.",
    );
    expect(await refusal('[]')).toBe("This file isn't a Workout Logger backup.");
  });

  it('a newer version is refused', async () => {
    const text = await backupText((f) => (f.schemaVersion = 99));
    expect(await refusal(text)).toBe(
      'This backup came from a newer version of the app. Update the app first.',
    );
  });

  it('schema version 9 is refused', async () => {
    const text = await backupText((f) => (f.schemaVersion = 9));
    expect(await refusal(text)).toContain('newer version');
  });

  it('data that fails the schema is refused', async () => {
    const text = await backupText((f) => {
      (f.data as { sets: { reps: number }[] }).sets[0]!.reps = -3;
    });
    expect(await refusal(text)).toContain('damaged');
  });

  it('broken references are refused and nothing is changed', async () => {
    const text = await backupText((f) => {
      (f.data as { sets: { exerciseId: string }[] }).sets[0]!.exerciseId = 'ghost';
    });
    expect(await refusal(text)).toContain('point at things that are missing');
    const { service, mem } = setup();
    const before = await mem.repo.exportAll();
    await expect(service.restore(fileOf(text))).rejects.toBeInstanceOf(RestoreError);
    expect(await mem.repo.exportAll()).toEqual(before);
    expect(await service.canUndoRestore()).toBe(false);
  });

  it('a routine item pointing at a missing exercise is refused', async () => {
    const text = await backupText((f) => {
      (
        f.data as { routines: { items: { exerciseId: string }[] }[] }
      ).routines[0]!.items[0]!.exerciseId = 'ghost';
    });
    expect(await refusal(text)).toContain('missing');
  });
});

describe('preview, restore and undo', () => {
  it('preview shows file counts, current counts and an unfinished workout', async () => {
    const current = makeFixture();
    current.workouts = [
      { ...current.workouts[0]!, id: 'live', status: 'in_progress', finishedAt: null },
    ];
    current.workoutExercises = [];
    current.sets = [];
    const { service } = setup(current);
    const other = await backupText();
    const preview = await service.previewRestore(fileOf(other));
    expect(preview.counts).toEqual({ exercises: 6, routines: 2, workouts: 11, sets: 31 });
    expect(preview.currentCounts).toEqual({ exercises: 6, routines: 2, workouts: 1, sets: 0 });
    expect(preview.hasInProgressWorkout).toBe(true);
    expect(preview.schemaVersion).toBe(8);
  });

  it('preview changes nothing', async () => {
    const { service, mem } = setup(createEmpty());
    await service.previewRestore(fileOf(await backupText()));
    expect((await mem.repo.counts()).workouts).toBe(0);
    expect(await service.canUndoRestore()).toBe(false);
  });

  it('restore keeps an undo copy, and undo brings the old data back and deletes the copy', async () => {
    const old = createEmpty();
    const { service, mem, restored } = setup(old);
    await service.restore(fileOf(await backupText()));
    expect((await mem.repo.counts()).workouts).toBe(11);
    expect(await service.canUndoRestore()).toBe(true);

    await service.undoRestore();
    expect(await mem.repo.exportAll()).toEqual(old);
    expect(await service.canUndoRestore()).toBe(false);
    expect(restored).toHaveLength(2);
  });

  it('a second restore replaces the earlier undo copy', async () => {
    const { service, mem } = setup(createEmpty());
    const text = await backupText();
    await service.restore(fileOf(text));
    await service.restore(fileOf(text));
    await service.undoRestore();
    expect((await mem.repo.counts()).workouts).toBe(11);
  });

  it('a failed replace keeps the old data, saves no undo copy and emits nothing', async () => {
    const { service, mem, restored } = setup();
    const before = await mem.repo.exportAll();
    mem.hooks.failReplace = true;
    await expect(service.restore(fileOf(await backupText()))).rejects.toThrow('disk full');
    expect(await mem.repo.exportAll()).toEqual(before);
    expect(await service.canUndoRestore()).toBe(false);
    expect(restored).toHaveLength(0);
  });

  it('undo with nothing saved says so', async () => {
    const { service } = setup();
    await expect(service.undoRestore()).rejects.toBeInstanceOf(RestoreError);
  });
});

describe('migration chain', () => {
  const bump = (n: number) => (f: { schemaVersion: number }) => ({
    ...f,
    schemaVersion: n + 1,
    [`v${n}`]: true,
  });

  it('runs one step at a time up to the target', () => {
    const out = migrateBackup({ schemaVersion: 1 }, 3, { 1: bump(1), 2: bump(2) });
    expect(out).toMatchObject({ schemaVersion: 3, v1: true, v2: true });
  });

  it('does nothing when already current', () => {
    expect(migrateBackup({ schemaVersion: 1 }, 1, {})).toEqual({ schemaVersion: 1 });
  });

  it('fails on a missing or wrong step', () => {
    expect(() => migrateBackup({ schemaVersion: 1 }, 2, {})).toThrow();
    expect(() =>
      migrateBackup({ schemaVersion: 1 }, 2, { 1: (f) => ({ ...f, schemaVersion: 6 }) }),
    ).toThrow();
  });
});

describe('schema version 1 files and undo copies', () => {
  const v1 = () => JSON.parse(JSON.stringify(v1File)) as typeof v1File;

  const withNoPauses = (data: typeof v1File.data) => ({
    ...data,
    workouts: data.workouts.map((w) => ({ ...w, pauses: [] })),
  });

  it('the frozen version 1 backup restores into version 8 with no pauses and every other record unchanged', async () => {
    expect(v1File.schemaVersion).toBe(1);
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v1File)));
    const after = await mem.repo.exportAll();
    expect(after).toEqual(withNoPauses(v1File.data));
    const out = await service.createBackupBlob();
    expect((JSON.parse(await textOf(out.blob)) as { schemaVersion: number }).schemaVersion).toBe(8);
  });

  it('migrates a version 1 file to version 8, adding only empty pauses to workouts', () => {
    const out = migrateBackup(v1());
    expect(out).toEqual({ ...v1(), schemaVersion: 8, data: withNoPauses(v1File.data) });
  });

  it('the frozen version 2 backup restores into version 8 with pauses: [] on every workout', async () => {
    expect(v2File.schemaVersion).toBe(2);
    expect(v2File.data.workouts.length).toBeGreaterThan(0);
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v2File)));
    const after = await mem.repo.exportAll();
    expect(after).toEqual(withNoPauses(v2File.data));
    expect(after.workouts.every((w) => Array.isArray(w.pauses) && w.pauses.length === 0)).toBe(
      true,
    );
  });

  it('the frozen version 3 backup restores into version 8 with every record unchanged', async () => {
    expect(v3File.schemaVersion).toBe(3);
    expect(migrateBackup(JSON.parse(JSON.stringify(v3File)) as RawBackup)).toEqual({
      ...v3File,
      schemaVersion: 8,
    });
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v3File)));
    expect(await mem.repo.exportAll()).toEqual(v3File.data);
  });

  it('a rated workout round trips, and a bad or lone rating is refused', () => {
    const good = makeFixture();
    expect(good.workouts.some((w) => w.sessionEffort === 7)).toBe(true);
    const rated = good.workouts.findIndex((w) => w.sessionEffort !== undefined);
    const change = (patch: Record<string, unknown>) => ({
      ...good,
      workouts: good.workouts.map((w, i) => (i === rated ? { ...w, ...patch } : w)),
    });
    expect(dataSnapshotSchema.safeParse(good).success).toBe(true);
    expect(dataSnapshotSchema.safeParse(change({ sessionEffort: 11 })).success).toBe(false);
    expect(dataSnapshotSchema.safeParse(change({ sessionEffort: 7.5 })).success).toBe(false);
    expect(dataSnapshotSchema.safeParse(change({ sessionEffortAt: undefined })).success).toBe(
      false,
    );
    expect(dataSnapshotSchema.safeParse(change({ sessionEffort: undefined })).success).toBe(false);
  });

  it('refuses a file with a bad pause', () => {
    const good = makeFixture();
    const bad = {
      ...good,
      workouts: good.workouts.map((w, i) =>
        i === 0 ? { ...w, pauses: [{ startedAt: 'x', endedAt: 5, reason: 'napping' }] } : w,
      ),
    };
    expect(dataSnapshotSchema.safeParse(bad).success).toBe(false);
    expect(dataSnapshotSchema.safeParse(good).success).toBe(true);
  });

  it('undo works with an undo copy saved at version 1', async () => {
    const { service, mem } = setup(createEmpty());
    await mem.repo.setMeta('restoreUndo', {
      savedAt: '2026-06-01T00:00:00.000Z',
      schemaVersion: 1,
      data: v1().data,
    });
    await service.undoRestore();
    expect(await mem.repo.exportAll()).toEqual(withNoPauses(v1File.data));
    expect(await service.canUndoRestore()).toBe(false);
  });

  it('undo refuses a copy from a newer version and changes nothing', async () => {
    const start = createEmpty();
    const { service, mem } = setup(start);
    await mem.repo.setMeta('restoreUndo', {
      savedAt: '2026-06-01T00:00:00.000Z',
      schemaVersion: 9,
      data: v1().data,
    });
    await expect(service.undoRestore()).rejects.toBeInstanceOf(RestoreError);
    expect(await mem.repo.exportAll()).toEqual(start);
  });
});

describe('cardio (schema version 5)', () => {
  type Loose = Record<string, unknown>;
  type CardioData = {
    exercises: Loose[];
    workoutExercises: (Loose & { id: string; pieces?: Loose[] })[];
    sets: Loose[];
  };

  it('the frozen version 4 backup restores into version 8 with every record unchanged', async () => {
    expect(v4File.schemaVersion).toBe(4);
    expect(migrateBackup(JSON.parse(JSON.stringify(v4File)) as RawBackup)).toEqual({
      ...v4File,
      schemaVersion: 8,
    });
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v4File)));
    expect(await mem.repo.exportAll()).toStrictEqual(v4File.data);
  });

  it('a backup with cardio restores deep-equal', async () => {
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(await backupText()));
    const after = await mem.repo.exportAll();
    expect(after).toStrictEqual(makeFixture());
    expect(after.workoutExercises.find((we) => we.id === 'we-cardio')?.pieces).toHaveLength(2);
  });

  const exercise = (d: CardioData, id: string) => d.exercises.find((e) => e.id === id)!;
  const piece = (d: CardioData) =>
    d.workoutExercises.find((we) => we.id === 'we-cardio')!.pieces![0]!;

  it.each<[string, (d: CardioData) => void]>([
    [
      'pieces on a strength exercise',
      (d) => (d.workoutExercises.find((we) => we.id === 'we-cardio')!.exerciseId = 'ex-bench'),
    ],
    ['a set on a cardio exercise', (d) => (d.sets[0]!.exerciseId = 'ex-cardio')],
    [
      'cardioSettings on a strength exercise',
      (d) => (exercise(d, 'ex-bench').cardioSettings = ['level']),
    ],
    ['seconds: 0', (d) => (piece(d).seconds = 0)],
    ['seconds: 1.5', (d) => (piece(d).seconds = 1.5)],
    ['effort: 11', (d) => (piece(d).effort = 11)],
    ['incline: -11', (d) => (piece(d).incline = -11)],
    ['distance: -1', (d) => (piece(d).distance = -1)],
    ['a missing distanceUnit', (d) => delete piece(d).distanceUnit],
  ])('refuses %s and changes nothing', async (_name, mutate) => {
    const text = await backupText((f) => mutate(f.data as CardioData));
    const { service, mem } = setup();
    const before = await mem.repo.exportAll();
    await expect(service.restore(fileOf(text))).rejects.toBeInstanceOf(RestoreError);
    expect(await mem.repo.exportAll()).toEqual(before);
    expect(await service.canUndoRestore()).toBe(false);
  });
});

describe('cardio timer (schema version 6)', () => {
  it('the frozen version 5 backup restores into version 8 with every record unchanged', async () => {
    expect(v5File.schemaVersion).toBe(5);
    expect(migrateBackup(JSON.parse(JSON.stringify(v5File)) as RawBackup)).toEqual({
      ...v5File,
      schemaVersion: 8,
    });
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v5File)));
    expect(await mem.repo.exportAll()).toStrictEqual(v5File.data);
  });

  it('a timed piece round trips', async () => {
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(await backupText()));
    const after = await mem.repo.exportAll();
    expect(after).toStrictEqual(makeFixture());
    const pieces = after.workoutExercises.find((we) => we.id === 'we-cardio')?.pieces;
    expect(pieces?.[0]?.startedAt).toBeDefined();
    expect(pieces?.[1]).not.toHaveProperty('startedAt');
  });

  /** The fixture plus two cardio exercises in its in-progress workout, the first one timing. */
  const running = () => {
    const data = makeFixture();
    const row = (id: string, order: number) => ({
      id,
      workoutId: 'w-live',
      exerciseId: 'ex-cardio',
      order,
      routineItemId: null,
    });
    data.workoutExercises.push(
      { ...row('we-timing', 1), timerStartedAt: '2026-03-12T17:20:00.000Z' },
      row('we-idle', 2),
    );
    return data;
  };

  it('an in-progress workout with a running timer round trips', async () => {
    const first = setup(running());
    const text = await textOf((await first.service.createBackupBlob()).blob);
    const second = setup(createEmpty());
    await second.service.restore(fileOf(text));
    expect(await second.mem.repo.exportAll()).toStrictEqual(running());
  });

  type Rows = { workoutExercises: { id: string; timerStartedAt?: string }[] };
  const startOn = (data: Rows, id: string) => {
    data.workoutExercises.find((we) => we.id === id)!.timerStartedAt = '2026-03-12T17:25:00.000Z';
  };

  it.each<[string, string]>([
    ['on a strength exercise', 'we-live'],
    ['in a finished workout', 'we-cardio'],
    ['twice in one workout', 'we-idle'],
  ])('refuses a timer %s', async (_name, id) => {
    const data = running();
    // Only the double case keeps the first timer running.
    if (id !== 'we-idle') {
      delete data.workoutExercises.find((we) => we.id === 'we-timing')!.timerStartedAt;
    }
    startOn(data, id);
    const text = await textOf((await setup(data).service.createBackupBlob()).blob);
    expect(await refusal(text)).toContain('missing');
  });
});

describe('workouts that wait to start (schema version 7)', () => {
  it('the frozen version 6 backup restores into version 8 with every record unchanged', async () => {
    expect(v6File.schemaVersion).toBe(6);
    expect(migrateBackup(JSON.parse(JSON.stringify(v6File)) as RawBackup)).toEqual({
      ...v6File,
      schemaVersion: 8,
    });
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v6File)));
    expect(await mem.repo.exportAll()).toStrictEqual(v6File.data);
  });

  /** The fixture with its in-progress workout not started: two exercises, nothing logged. */
  const waiting = () => {
    const data = makeFixture();
    const live = data.workouts.find((w) => w.id === 'w-live')!;
    live.notStarted = true;
    live.pauses = [];
    data.sets = data.sets.filter((s) => s.workoutId !== 'w-live');
    data.workoutExercises.push({
      id: 'we-waiting',
      workoutId: 'w-live',
      exerciseId: 'ex-cardio',
      order: 1,
      routineItemId: null,
    });
    return data;
  };

  it('a workout that has not started round trips', async () => {
    const first = setup(waiting());
    const text = await textOf((await first.service.createBackupBlob()).blob);
    const second = setup(createEmpty());
    await second.service.restore(fileOf(text));
    expect(await second.mem.repo.exportAll()).toStrictEqual(waiting());
  });

  type Data = ReturnType<typeof makeFixture>;
  const row = (d: Data, id: string) => d.workoutExercises.find((we) => we.id === id)!;

  it.each<[string, (d: Data) => void]>([
    ['on a finished workout', (d) => (d.workouts[0]!.notStarted = true)],
    [
      'with a pause',
      (d) =>
        (d.workouts.find((w) => w.id === 'w-live')!.pauses = [
          { startedAt: '2026-03-12T17:10:00.000Z', endedAt: null, reason: 'paused' },
        ]),
    ],
    ['with a set', (d) => d.sets.push({ ...makeFixture().sets.at(-1)! })],
    [
      'with a piece',
      (d) =>
        (row(d, 'we-waiting').pieces = [
          { ...makeFixture().workoutExercises.find((we) => we.pieces)!.pieces![1]! },
        ]),
    ],
    [
      'with a running timer',
      (d) => (row(d, 'we-waiting').timerStartedAt = '2026-03-12T17:25:00.000Z'),
    ],
  ])('refuses notStarted %s and changes nothing', async (_name, mutate) => {
    const data = waiting();
    mutate(data);
    const text = await textOf((await setup(data).service.createBackupBlob()).blob);
    expect(await refusal(text)).toContain('missing');
    const { service, mem } = setup();
    const before = await mem.repo.exportAll();
    await expect(service.restore(fileOf(text))).rejects.toBeInstanceOf(RestoreError);
    expect(await mem.repo.exportAll()).toEqual(before);
    expect(await service.canUndoRestore()).toBe(false);
  });
});

describe('boxing rounds (schema version 8)', () => {
  it('the frozen version 7 backup restores into version 8 with every record unchanged', async () => {
    expect(v7File.schemaVersion).toBe(7);
    expect(migrateBackup(JSON.parse(JSON.stringify(v7File)) as RawBackup)).toEqual({
      ...v7File,
      schemaVersion: 8,
    });
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(JSON.stringify(v7File)));
    const after = await mem.repo.exportAll();
    expect(after).toStrictEqual(v7File.data);
    expect(after.exercises.some((e) => 'cardioStyle' in e)).toBe(false);
  });

  it('a rounds exercise round trips deep-equal', async () => {
    const { service, mem } = setup(createEmpty());
    await service.restore(fileOf(await backupText()));
    const after = await mem.repo.exportAll();
    expect(after).toStrictEqual(makeFixture());
    expect(after.exercises.find((e) => e.id === 'ex-rounds')?.cardioStyle).toBe('rounds');
    expect(after.workoutExercises.find((we) => we.id === 'we-rounds')?.pieces).toHaveLength(2);
  });

  type Data = { exercises: { id: string; cardioStyle?: string }[] };
  const exercise = (d: Data, id: string) => d.exercises.find((e) => e.id === id)!;

  it.each<[string, (d: Data) => void]>([
    ['on a strength exercise', (d) => (exercise(d, 'ex-bench').cardioStyle = 'rounds')],
    ["of 'laps'", (d) => (exercise(d, 'ex-rounds').cardioStyle = 'laps')],
  ])('refuses a cardioStyle %s and changes nothing', async (_name, mutate) => {
    const text = await backupText((f) => mutate(f.data as Data));
    const { service, mem } = setup();
    const before = await mem.repo.exportAll();
    await expect(service.restore(fileOf(text))).rejects.toBeInstanceOf(RestoreError);
    expect(await mem.repo.exportAll()).toEqual(before);
    expect(await service.canUndoRestore()).toBe(false);
  });
});

describe('stricter checks on restore', () => {
  type Data = ReturnType<typeof makeFixture>;
  const pieces = (d: Data) => d.workoutExercises.find((we) => we.id === 'we-cardio')!.pieces!;

  async function changed(mutate: (d: Data) => void): Promise<string> {
    return backupText((f) => mutate(f.data as Data));
  }

  async function expectRefused(file: File, message: string): Promise<void> {
    const { service, mem, restored } = setup();
    const before = await mem.repo.exportAll();
    await expect(service.restore(file)).rejects.toThrow(message);
    expect(await mem.repo.exportAll()).toEqual(before);
    expect(await service.canUndoRestore()).toBe(false);
    expect(restored).toHaveLength(0);
  }

  it.each<[string, (d: Data) => void]>([
    ['a made-up time zone', (d) => (d.workouts[0]!.timeZone = 'Not/AZone')],
    ['an impossible localDate', (d) => (d.workouts[0]!.localDate = '2026-13-45')],
    ['a localDate that is not a date', (d) => (d.workouts[0]!.localDate = 'x')],
    ['a word for startedAt', (d) => (d.workouts[0]!.startedAt = 'yesterday')],
    ['an empty completedAt', (d) => (d.sets[0]!.completedAt = '')],
    ['a 201-character exercise name', (d) => (d.exercises[0]!.name = 'a'.repeat(201))],
    ['a 20,001-character note', (d) => (d.sets[0]!.notes = 'a'.repeat(20_001))],
    ['a 101-character id', (d) => (d.routines[0]!.id = 'a'.repeat(101))],
  ])('refuses %s', async (_name, mutate) => {
    await expectRefused(fileOf(await changed(mutate)), 'damaged');
  });

  it.each<[string, (d: Data) => void]>([
    ['exercises', (d) => d.exercises.push({ ...d.exercises[0]! })],
    ['routines', (d) => d.routines.push({ ...d.routines[0]! })],
    ['routine items', (d) => d.routines[0]!.items.push({ ...d.routines[0]!.items[0]! })],
    ['workouts', (d) => d.workouts.push({ ...d.workouts[0]! })],
    ['workout exercises', (d) => d.workoutExercises.push({ ...d.workoutExercises[0]! })],
    ['sets', (d) => d.sets.push({ ...d.sets[0]! })],
    ['pieces', (d) => (pieces(d)[1]!.id = pieces(d)[0]!.id)],
  ])('refuses two %s with the same id', async (_name, mutate) => {
    await expectRefused(fileOf(await changed(mutate)), 'damaged');
  });

  it('restores a name of 80 characters and a note of 20,000', async () => {
    const { service, mem } = setup(createEmpty());
    await service.restore(
      fileOf(
        await changed((d) => {
          d.exercises[0]!.name = 'a'.repeat(80);
          d.sets[0]!.notes = 'b'.repeat(20_000);
        }),
      ),
    );
    const after = await mem.repo.exportAll();
    expect(after.exercises[0]?.name).toHaveLength(80);
    expect(after.sets[0]?.notes).toHaveLength(20_000);
  });

  it('refuses a file over 50 MB without reading it', async () => {
    const huge = {
      size: 50 * 1024 * 1024 + 1,
      text: (): Promise<string> => {
        throw new Error('the file was read');
      },
    } as unknown as File;
    await expectRefused(huge, 'too big to be a backup');
    await expect(setup().service.previewRestore(huge)).rejects.toThrow('too big to be a backup');
  });
});

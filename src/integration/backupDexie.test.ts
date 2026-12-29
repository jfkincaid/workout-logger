import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import v4File from '../core/backup/__fixtures__/backup-v4.json';
import v7File from '../core/backup/__fixtures__/backup-v7.json';
import { makeFixture } from '../core/backup/__fixtures__/makeFixture';
import { createBackupService } from '../core/backup/backupService';
import { seedExercises } from '../core/data/seed';
import { EventBus } from '../core/events/eventBus';
import type { CoreEvents } from '../core/events/types';
import { createSettingsService } from '../core/services/settingsService';
import { WorkoutLoggerDb } from '../storage/dexie/db';
import { createDexieRepository } from '../storage/dexie/dexieRepository';

/** The backup round trip on the real Dexie repository (in-memory fake IndexedDB). */
describe('backup on Dexie', () => {
  it('exports, restores into an empty database, and exports the same data again', async () => {
    const make = (name: string) => {
      const repository = createDexieRepository(new WorkoutLoggerDb(name));
      return {
        repository,
        service: createBackupService({
          repository,
          settings: createSettingsService(repository),
          events: new EventBus<CoreEvents>(),
          clock: () => new Date('2026-06-15T12:00:00.000Z'),
          appVersion: '0.0.0',
        }),
      };
    };
    const a = make('backup-a');
    await a.repository.replaceAll(makeFixture());
    const text = await (await a.service.createBackupBlob()).blob.text();

    const b = make('backup-b');
    await b.service.restore(new File([text], 'b.json'));
    const again = await (await b.service.createBackupBlob()).blob.text();
    expect((JSON.parse(again) as { data: unknown }).data).toEqual(
      (JSON.parse(text) as { data: unknown }).data,
    );
    expect(await b.service.canUndoRestore()).toBe(true);
    await b.service.undoRestore();
    expect((await b.repository.counts()).workouts).toBe(0);
  });

  it('restores a cardio backup over a seeded database and backs up the same data', async () => {
    const repository = createDexieRepository(new WorkoutLoggerDb('backup-cardio'));
    const service = createBackupService({
      repository,
      settings: createSettingsService(repository),
      events: new EventBus<CoreEvents>(),
      clock: () => new Date('2026-06-15T12:00:00.000Z'),
      appVersion: '0.0.0',
    });
    await repository.replaceAll(makeFixture());
    const text = await (await service.createBackupBlob()).blob.text();
    await service.restore(new File([text], 'b.json'));
    const again = await (await service.createBackupBlob()).blob.text();
    const data = (JSON.parse(again) as { data: ReturnType<typeof makeFixture> }).data;
    expect(data).toEqual((JSON.parse(text) as { data: unknown }).data);
    expect(data.workoutExercises.find((we) => we.id === 'we-cardio')?.pieces).toHaveLength(2);
  });

  it('opens a version 4 database at version 8 with its rows unchanged', async () => {
    const old = new Dexie('upgrade-v4');
    old.version(4).stores({
      exercises: 'id, &builtinKey, name, archived',
      routines: 'id, name, archived',
      workouts: 'id, status, localDate, startedAt',
      workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
      sets: 'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
      settings: 'key',
      pluginData: '[pluginId+key], pluginId',
      pluginMeta: 'pluginId',
      meta: 'key',
    });
    const tables = Object.entries(v4File.data) as [string, object[]][];
    for (const [name, rows] of tables) await old.table(name).bulkAdd(structuredClone(rows));
    const before = await Promise.all(tables.map(([name]) => old.table(name).toArray()));
    old.close();

    const db = new WorkoutLoggerDb('upgrade-v4');
    await db.open();
    expect(db.verno).toBe(8);
    const after = await Promise.all(tables.map(([name]) => db.table(name).toArray()));
    expect(after).toStrictEqual(before);
    db.close();
  });

  it('restores a rounds exercise over a seeded database and backs up the same data', async () => {
    const repository = createDexieRepository(new WorkoutLoggerDb('backup-rounds'));
    const service = createBackupService({
      repository,
      settings: createSettingsService(repository),
      events: new EventBus<CoreEvents>(),
      clock: () => new Date('2026-06-15T12:00:00.000Z'),
      appVersion: '0.0.0',
    });
    await repository.replaceAll(makeFixture());
    const text = await (await service.createBackupBlob()).blob.text();
    await repository.replaceAll({
      ...makeFixture(),
      exercises: [],
      routines: [],
      workouts: [],
      workoutExercises: [],
      sets: [],
    });
    await seedExercises(repository);
    await service.restore(new File([text], 'b.json'));
    const again = await (await service.createBackupBlob()).blob.text();
    const data = (JSON.parse(again) as { data: ReturnType<typeof makeFixture> }).data;
    expect(data).toEqual((JSON.parse(text) as { data: unknown }).data);
    expect(data.exercises.find((e) => e.id === 'ex-rounds')?.cardioStyle).toBe('rounds');
  });

  it('opens a version 7 database at version 8 with its rows unchanged', async () => {
    const old = new Dexie('upgrade-v7');
    old.version(7).stores({
      exercises: 'id, &builtinKey, name, archived',
      routines: 'id, name, archived',
      workouts: 'id, status, localDate, startedAt',
      workoutExercises: 'id, workoutId, exerciseId, [workoutId+order]',
      sets: 'id, workoutId, workoutExerciseId, exerciseId, completedAt, [exerciseId+completedAt]',
      settings: 'key',
      pluginData: '[pluginId+key], pluginId',
      pluginMeta: 'pluginId',
      meta: 'key',
    });
    const tables = Object.entries(v7File.data) as [string, object[]][];
    for (const [name, rows] of tables) await old.table(name).bulkAdd(structuredClone(rows));
    const before = await Promise.all(tables.map(([name]) => old.table(name).toArray()));
    old.close();

    const db = new WorkoutLoggerDb('upgrade-v7');
    await db.open();
    expect(db.verno).toBe(8);
    const after = await Promise.all(tables.map(([name]) => db.table(name).toArray()));
    expect(after).toStrictEqual(before);
    db.close();
  });
});

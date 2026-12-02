import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { makeFixture } from '../core/backup/__fixtures__/makeFixture';
import { createBackupService } from '../core/backup/backupService';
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
});

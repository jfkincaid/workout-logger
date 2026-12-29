import type { BackupApi, RestorePreview } from '../../plugin-api';
import type { Repository } from '../../storage/repository';
import type { EventBus } from '../events/eventBus';
import type { CoreEvents } from '../events/types';
import { nowIso, type Clock } from '../model/time';
import type { SettingsService } from '../services/settingsService';
import { RestoreError } from './errors';
import { applyRestore, applyUndo, parseBackup, readUndo } from './restore';
import { backupFileName, createBackupFile, serializeBackup } from './snapshot';

export interface BackupServiceDeps {
  repository: Pick<
    Repository,
    | 'exportAll'
    | 'replaceAll'
    | 'getMeta'
    | 'setMeta'
    | 'transaction'
    | 'counts'
    | 'getActiveWorkout'
  >;
  settings: Pick<SettingsService, 'set'>;
  events: Pick<EventBus<CoreEvents>, 'emit'>;
  clock: Clock;
  appVersion: string;
}

/** A real backup of several years is a few MB. */
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

async function readText(file: File): Promise<string> {
  if (file.size > MAX_BACKUP_BYTES) {
    throw new RestoreError(
      'This file is too big to be a backup from this app. Nothing was changed.',
    );
  }
  try {
    return await file.text();
  } catch {
    throw new RestoreError("This file couldn't be read.");
  }
}

/** The BackupApi plugins granted `backup` get (docs section 5.1). */
export function createBackupService(deps: BackupServiceDeps): BackupApi {
  const { repository, settings, events, clock } = deps;

  return {
    async createBackupBlob() {
      const file = await createBackupFile(repository, deps.appVersion, clock);
      const blob = new Blob([serializeBackup(file)], { type: 'application/json' });
      await settings.set('lastBackupAt', file.exportedAt);
      return { name: backupFileName(clock), blob };
    },

    async previewRestore(file: File): Promise<RestorePreview> {
      const { file: parsed, counts } = parseBackup(await readText(file));
      return {
        schemaVersion: parsed.schemaVersion,
        exportedAt: parsed.exportedAt,
        counts,
        currentCounts: await repository.counts(),
        hasInProgressWorkout: (await repository.getActiveWorkout()) !== undefined,
      };
    },

    async restore(file: File): Promise<void> {
      const { file: parsed } = parseBackup(await readText(file));
      await applyRestore(repository, parsed, nowIso(clock));
      await events.emit('data.restored', { at: nowIso(clock) });
    },

    async canUndoRestore() {
      return (await readUndo(repository)) !== null;
    },

    async undoRestore() {
      await applyUndo(repository);
      await events.emit('data.restored', { at: nowIso(clock) });
    },
  };
}

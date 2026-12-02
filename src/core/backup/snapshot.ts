import { DATA_SCHEMA_VERSION } from '../model/schema';
import { nowIso, type Clock } from '../model/time';
import type { Repository } from '../../storage/repository';
import { BACKUP_FORMAT, type BackupFile } from './format';

export function dateStamp(date: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Everything except meta, wrapped as a backup file. */
export async function createBackupFile(
  repo: Pick<Repository, 'exportAll'>,
  appVersion: string,
  clock: Clock,
): Promise<BackupFile> {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: DATA_SCHEMA_VERSION,
    appVersion,
    exportedAt: nowIso(clock),
    data: await repo.exportAll(),
  };
}

/** Pretty-printed with 2-space indent (docs section 6.3). */
export function backupFileName(clock: Clock): string {
  return `workout-logger-backup-${dateStamp(clock())}.json`;
}

export function serializeBackup(file: BackupFile): string {
  return JSON.stringify(file, null, 2);
}

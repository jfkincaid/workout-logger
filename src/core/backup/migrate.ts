import { DATA_SCHEMA_VERSION } from '../model/schema';

/** A raw backup file at some schema version. Migrations are pure and never edited after release. */
export type RawBackup = { schemaVersion: number; [key: string]: unknown };
export type BackupMigration = (file: RawBackup) => RawBackup;

/** Version 2 adds optional `weightMeans` and `sides` to exercises; absent means the defaults. */
export function migrateBackup_v1_to_v2(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 2 };
}

/**
 * Key n holds `migrateBackup_v{n}_to_v{n+1}` (docs section 6.4).
 * When DATA_SCHEMA_VERSION goes up, add the step here with a frozen fixture and a test.
 */
export const backupMigrations: Record<number, BackupMigration> = {
  1: migrateBackup_v1_to_v2,
};

/** Runs migrations one step at a time until the file reaches `target`. */
export function migrateBackup(
  file: RawBackup,
  target: number = DATA_SCHEMA_VERSION,
  steps: Record<number, BackupMigration> = backupMigrations,
): RawBackup {
  let current = file;
  while (current.schemaVersion < target) {
    const step = steps[current.schemaVersion];
    if (!step) throw new Error(`No backup migration from version ${current.schemaVersion}.`);
    const next = step(current);
    if (next.schemaVersion !== current.schemaVersion + 1) {
      throw new Error('A backup migration must raise the version by exactly one.');
    }
    current = next;
  }
  return current;
}

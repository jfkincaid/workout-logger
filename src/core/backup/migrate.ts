import { DATA_SCHEMA_VERSION } from '../model/schema';

/** A raw backup file at some schema version. Migrations are pure and never edited after release. */
export type RawBackup = { schemaVersion: number; [key: string]: unknown };
export type BackupMigration = (file: RawBackup) => RawBackup;

/** Version 2 adds optional `weightMeans` and `sides` to exercises; absent means the defaults. */
export function migrateBackup_v1_to_v2(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 2 };
}

/** Version 3 adds `pauses` to workouts (fix 18b); every earlier workout was never paused. */
export function migrateBackup_v2_to_v3(file: RawBackup): RawBackup {
  const data = file.data as { workouts?: Record<string, unknown>[] } | undefined;
  if (!data || !Array.isArray(data.workouts)) return { ...file, schemaVersion: 3 };
  return {
    ...file,
    schemaVersion: 3,
    data: { ...data, workouts: data.workouts.map((w) => ({ ...w, pauses: [] })) },
  };
}

/** Version 4 adds optional `sessionEffort` and `sessionEffortAt` to workouts (fix 18e); absent means not rated. */
export function migrateBackup_v3_to_v4(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 4 };
}

/** Version 5 adds optional cardio fields to exercises and workout exercises (task 42); absent means strength, no pieces. */
export function migrateBackup_v4_to_v5(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 5 };
}

/** Version 6 adds the optional cardio timer fields (task 50); absent means no timer and typed in. */
export function migrateBackup_v5_to_v6(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 6 };
}

/** Version 7 adds optional `notStarted` to workouts (fix 18h); absent means the clock has started. */
export function migrateBackup_v6_to_v7(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 7 };
}

/** Version 8 adds optional `cardioStyle` to exercises (fix 43b); absent means time and distance. */
export function migrateBackup_v7_to_v8(file: RawBackup): RawBackup {
  return { ...file, schemaVersion: 8 };
}

/**
 * Key n holds `migrateBackup_v{n}_to_v{n+1}` (docs section 6.4).
 * When DATA_SCHEMA_VERSION goes up, add the step here with a frozen fixture and a test.
 */
export const backupMigrations: Record<number, BackupMigration> = {
  1: migrateBackup_v1_to_v2,
  2: migrateBackup_v2_to_v3,
  3: migrateBackup_v3_to_v4,
  4: migrateBackup_v4_to_v5,
  5: migrateBackup_v5_to_v6,
  6: migrateBackup_v6_to_v7,
  7: migrateBackup_v7_to_v8,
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

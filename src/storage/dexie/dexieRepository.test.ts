import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';
import { runRepositoryContract } from '../repositoryContract';
import { WorkoutLoggerDb } from './db';
import { createDexieRepository } from './dexieRepository';

const opened: WorkoutLoggerDb[] = [];
let n = 0;

afterEach(async () => {
  for (const db of opened.splice(0)) {
    db.close();
    await db.delete();
  }
});

runRepositoryContract('Dexie repository', async () => {
  const db = new WorkoutLoggerDb(`test-db-${n++}`);
  opened.push(db);
  return createDexieRepository(db);
});

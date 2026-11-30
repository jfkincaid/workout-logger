# Task 8: Repository interface and Dexie implementation

Milestone 1: Core data layer
Depends on: 7 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.1, 4.2, 4.5
- `docs/storage-and-backup.md`: section 6.1
- `src/core/model/types.ts`
- `src/core/model/schema.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`repository.ts` (section 6.1), `db.ts` (section 4.5), `dexieRepository.ts`. A shared test suite `repositoryContract.ts` that takes a `() => Promise<Repository>` factory, so a future SQLite repository can reuse it; run it against Dexie with `fake-indexeddb`.

## Files to touch

`src/storage/repository.ts`, `src/storage/repositoryContract.ts`, `src/storage/dexie/db.ts`, `src/storage/dexie/dexieRepository.ts`, `src/storage/dexie/dexieRepository.test.ts`, `package.json`.

## Done when

Contract tests cover CRUD for every table, cascading deletes (workout to workout exercises to sets), `getActiveWorkout`, `listSets` by exercise in date order, `replaceAll` leaving no old rows, `transaction` rollback on a thrown error, and `builtinKey` uniqueness with custom exercises lacking the key.

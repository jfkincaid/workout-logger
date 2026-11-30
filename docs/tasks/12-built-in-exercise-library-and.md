# Task 12: Built-in exercise library and seeding

Milestone 1: Core data layer
Depends on: 8 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.4
- `src/storage/repository.ts`
- `src/core/model/types.ts`
- `src/core/model/ids.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`exercises.json` per section 4.4 (about 100 entries, our own wording). `seed.ts`: for each entry with no exercise of that `builtinKey`, insert one with a new UUID; never change or delete existing ones (so a user's archive stays). Runs at every boot; idempotent. A test checks the JSON: unique keys, kebab-case, valid equipment and muscles, names unique, required staples present.

Note: `src/core/data/exercises.json` is blocked from reading in `.claude/settings.json` to save cost. Write the whole file in one go with the Write tool, and let `exercises.test.ts` check it. If the test fails, write the whole file again with the fix rather than reading it back; if you truly must read it, ask the owner to allow it for this session.

## Files to touch

`src/core/data/exercises.json`, `src/core/data/seed.ts`, `src/core/data/seed.test.ts`, `src/core/data/exercises.test.ts`.

## Done when

Tests pass; seeding twice leaves the same count; archived built-ins stay archived after reseeding.

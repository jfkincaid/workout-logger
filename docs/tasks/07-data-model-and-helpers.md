# Task 7: Data model and helpers

Milestone 1: Core data layer
Depends on: 1 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/data-model.md`: section 4.1 to 4.3

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

`types.ts` exactly as section 4.2; `schema.ts` with `DATA_SCHEMA_VERSION = 1` and table names; `ids.ts` (`newId()` wraps `crypto.randomUUID()`); `time.ts` (`nowIso(clock)`, `localDateOf(iso, timeZone)`, `currentTimeZone()`, duration and date formatters); `units.ts` (`LB_PER_KG = 2.2046226218`, `convertWeight`, `formatWeight(value, unit)` with up to 1 decimal, trimming `.0`); validation helpers for the limits in 4.2.

## Files to touch

`src/core/model/*.ts` and tests.

## Done when

Tests cover `localDateOf` across midnight in `America/New_York` and DST change days, `convertWeight` both ways within 0.001, and every validation limit.

# Task 9: Core event bus

Milestone 1: Core data layer
Depends on: 7 (each must show `done` in STATUS.md)

## Read first, and only these

- `docs/plugin-api.md`: section 5.1, the CoreEvents block only
- `src/core/model/types.ts`

If one of these files does not exist yet, the task that makes it is not done: stop and say so. Open other files only if a check fails and you need to, and name them in the pull request.

## Build

Typed `EventBus<CoreEvents>` with `on`, `emit`, handler isolation (a throwing or rejecting handler is caught and reported through an `onHandlerError` callback, others still run). `CoreEvents` lives in `src/core/events/types.ts`; `src/plugin-api` will re-export it in task 20.

## Files to touch

`src/core/events/eventBus.ts`, `src/core/events/types.ts`, test.

## Done when

Tests show typed payloads, unsubscribe works, a throwing handler doesn't stop the others.

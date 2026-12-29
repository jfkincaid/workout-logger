# Plugin API changelog

Every change to `src/plugin-api/index.ts` gets a dated line here, breaking or not (docs/plugin-api.md section 5.4).

- 2026-12-02: API version 1. First version of the plugin API types: manifest, plugin and context, UI, events, history, exports, settings, plugin storage, platform and the privileged backup API.
- 2026-12-04: Added the `deleteWorkout` capability and `ctx.workouts.requestDelete` (not breaking; API version stays 1).
- 2026-12-04: `Exercise` gains optional `weightMeans` and `sides` (not breaking; API version stays 1).
- 2026-12-09: Added the `workout.paused` and `workout.unpaused` events; `Workout` gains `pauses` (not breaking; API version stays 1).
- 2026-12-06: Added the `workoutDetail.summary` slot and re-exported the `Muscle` type (not breaking; API version stays 1).
- 2026-12-09: Added the `workout.reopened` event, sent when a finished workout is put back in progress (not breaking; API version stays 1).
- 2026-12-12: `Workout` gains optional `sessionEffort` and `sessionEffortAt` (not breaking; `PLUGIN_API_VERSION` stays 1).
- 2026-12-27: `Exercise` gains optional `type` and `cardioSettings`, `WorkoutExercise` gains optional `pieces`, and the `CardioPiece`, `ExerciseType`, `CardioSetting` and `DistanceUnit` types are exported (not breaking; `PLUGIN_API_VERSION` stays 1).
- 2026-12-27: Added the `piece.logged`, `piece.edited` and `piece.deleted` events (not breaking; `PLUGIN_API_VERSION` stays 1).
- 2026-12-27: `WorkoutSummary` gains `cardioSeconds`, `ExercisePerformance` gains `pieces`, and `HistoryQuery` gains `piecesForExercise` with the `PieceWithContext` type (not breaking; `PLUGIN_API_VERSION` stays 1).
- 2026-12-27: `WorkoutExercise` gains optional `timerStartedAt`, `CardioPiece` gains optional `startedAt`, and the `cardioTimer.started` and `cardioTimer.stopped` events were added (not breaking; `PLUGIN_API_VERSION` stays 1).
- 2026-12-28: `Workout` gains optional `notStarted`, the workout service gains `beginWorkout`, and the `workout.begun` event was added (not breaking; `PLUGIN_API_VERSION` stays 1).
- 2026-12-29: `Exercise` gains optional `cardioStyle` and the `CardioStyle` type is exported (not breaking; `PLUGIN_API_VERSION` stays 1).

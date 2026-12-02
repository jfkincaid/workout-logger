import type { Platform } from '../platform/platform';
import type { Repository } from '../storage/repository';
import { EventBus, type EventBusOptions } from './events/eventBus';
import type { CoreEvents } from './events/types';
import type { Clock } from './model/time';
import { createExerciseService, type ExerciseService } from './services/exerciseService';
import { createHistoryService, type HistoryService } from './services/historyService';
import { createRoutineService, type RoutineService } from './services/routineService';
import { createSettingsService, type SettingsService } from './services/settingsService';
import { createWorkoutService, type WorkoutService } from './services/workoutService';

export interface CoreDeps {
  repository: Repository;
  platform: Platform;
  clock: Clock;
  /** Reports a handler that threw. Optional. */
  onHandlerError?: EventBusOptions['onHandlerError'];
}

export interface Core {
  repository: Repository;
  platform: Platform;
  events: EventBus<CoreEvents>;
  settings: SettingsService;
  exercises: ExerciseService;
  workouts: WorkoutService;
  history: HistoryService;
  routines: RoutineService;
}

/** Wires the services together. Everything the screens need from the core comes from here. */
export function createCore(deps: CoreDeps): Core {
  const { repository, platform, clock } = deps;
  const events = new EventBus<CoreEvents>(
    deps.onHandlerError ? { onHandlerError: deps.onHandlerError } : {},
  );
  const settings = createSettingsService(repository);
  const exercises = createExerciseService({ repository, events, clock });
  const workouts = createWorkoutService({ repository, settings, platform, events, clock });
  const history = createHistoryService({ repository });
  const routines = createRoutineService({ repository, events, clock });
  return { repository, platform, events, settings, exercises, workouts, history, routines };
}

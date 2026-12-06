import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { ExerciseHistoryScreen } from './ExerciseHistoryScreen';
import { HistoryScreen } from './HistoryScreen';
import { SessionCard } from './SessionCard';

const historyPlugin: Plugin = {
  manifest: {
    id: 'history',
    name: 'History',
    version: '1.3.0',
    apiVersion: PLUGIN_API_VERSION,
    capabilities: ['deleteWorkout'],
    description: 'Browse past workouts and each exercise’s past sessions.',
  },
  activate(ctx) {
    ctx.ui.registerScreen({ id: 'workouts', title: 'Workouts', component: HistoryScreen });
    ctx.ui.registerScreen({
      id: 'exercise',
      title: 'Exercise history',
      pathParams: ['exerciseId'],
      component: ExerciseHistoryScreen,
    });
    ctx.ui.registerSlot('workoutDetail.summary', SessionCard);
    ctx.ui.registerNavTab({
      id: 'history',
      label: 'History',
      icon: 'history',
      screenId: 'workouts',
      order: 20,
    });
  },
};

export default historyPlugin;

import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { RestBar } from './RestBar';
import { RestTimer } from './restTimer';

let timer: RestTimer | null = null;

const restTimerPlugin: Plugin = {
  manifest: {
    id: 'rest-timer',
    name: 'Rest timer',
    version: '1.0.0',
    apiVersion: PLUGIN_API_VERSION,
    description: 'Counts down your rest after each set.',
  },
  async activate(ctx) {
    ctx.settings.register([
      {
        key: 'autoStart',
        label: 'Start automatically after each set',
        type: 'boolean',
        default: true,
      },
      {
        key: 'chime',
        label: 'Play a chime when rest ends',
        type: 'boolean',
        default: true,
        help: 'On iPhone, the alert only sounds while the app is open on screen.',
      },
    ]);
    const t = new RestTimer(ctx);
    timer = t;
    ctx.ui.registerSlot('workout.header', (props) => <RestBar {...props} timer={t} />);
    await t.start();
  },
  deactivate() {
    timer?.stop();
    timer = null;
  },
};

export default restTimerPlugin;

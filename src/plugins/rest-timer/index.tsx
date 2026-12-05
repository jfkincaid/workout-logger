import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { RestBar } from './RestBar';
import { RestTimer } from './restTimer';

let timer: RestTimer | null = null;

const restTimerPlugin: Plugin = {
  manifest: {
    id: 'rest-timer',
    name: 'Rest timer',
    version: '1.1.0',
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
        key: 'warmupRest',
        label: 'Rest after warm-up sets',
        type: 'select',
        default: 'same',
        options: [
          { value: 'same', label: 'Same as working sets' },
          { value: '30', label: '0:30' },
          { value: '45', label: '0:45' },
          { value: '60', label: '1:00' },
          { value: 'off', label: 'Off' },
        ],
        help: 'A shorter rest after light warm-ups. No study has compared warm-up rest lengths, so this is a sensible default, not a research finding.',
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

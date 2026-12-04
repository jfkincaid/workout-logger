import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { CalendarScreen } from './CalendarScreen';

const calendarPlugin: Plugin = {
  manifest: {
    id: 'calendar',
    name: 'Calendar',
    version: '1.0.0',
    apiVersion: PLUGIN_API_VERSION,
    description: 'A month view with a dot on every day you trained.',
  },
  activate(ctx) {
    ctx.ui.registerScreen({ id: 'month', title: 'Calendar', component: CalendarScreen });
    ctx.ui.registerNavTab({
      id: 'calendar',
      label: 'Calendar',
      icon: 'calendar',
      screenId: 'month',
      order: 30,
    });
  },
};

export default calendarPlugin;

import type { Plugin } from '../../plugin-api';
import { PLUGIN_API_VERSION } from '../../plugin-api';
import { DataScreen } from './DataScreen';

const dataPlugin: Plugin = {
  manifest: {
    id: 'data',
    name: 'Data',
    version: '1.0.0',
    apiVersion: PLUGIN_API_VERSION,
    description: 'Charts from your own logs, worked out on this phone.',
  },
  activate(ctx) {
    ctx.ui.registerScreen({ id: 'data', title: 'Data', component: DataScreen });
    ctx.ui.registerNavTab({
      id: 'data',
      label: 'Data',
      icon: 'chart',
      screenId: 'data',
      order: 40,
    });
  },
};

export default dataPlugin;

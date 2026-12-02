import { render } from 'preact';
import { App } from './app/App';
import { CoreContext } from './app/coreContext';
import { createCore } from './core';
import { seedExercises } from './core/data/seed';
import { systemClock } from './core/model/time';
import { createWebPlatform } from './platform/web/webPlatform';
import { startPlugins } from './plugin-host/host';
import { createExtensionPoints } from './plugin-host/extensionPoints';
import { registry } from './plugins/registry';
import { showToast } from './ui';
import { createDexieRepository } from './storage/dexie/dexieRepository';

async function boot(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  const repository = createDexieRepository();
  await seedExercises(repository);
  const core = createCore({
    repository,
    platform: createWebPlatform(),
    clock: systemClock,
    onHandlerError: (error, eventName) => console.error(`Handler for ${eventName} failed`, error),
  });
  const extensions = createExtensionPoints();
  // The status list is kept for the Settings screen (task 23).
  await startPlugins(
    {
      repository,
      events: core.events,
      settings: core.settings,
      history: core.history,
      platform: core.platform,
      extensions,
      toast: (message, opts) => showToast(message, opts?.durationMs),
      confirm: async () => false, // TODO(task 23): the real confirm dialog arrives with the Settings screen.
      disabledPlugins: await core.settings.get('disabledPlugins'),
    },
    registry,
  );
  render(
    <CoreContext.Provider value={core}>
      <App />
    </CoreContext.Provider>,
    root,
  );
}

void boot();

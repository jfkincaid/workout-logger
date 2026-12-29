import { render } from 'preact';
import { App } from './app/App';
import { isFramed } from './app/frame';
import { CoreContext } from './app/coreContext';
import { version as appVersion } from '../package.json';
import { createCore } from './core';
import { createBackupService } from './core/backup/backupService';
import { seedExercises } from './core/data/seed';
import { watchVisibility } from './core/visibility';
import { systemClock } from './core/model/time';
import { createWebPlatform } from './platform/web/webPlatform';
import { startPlugins } from './plugin-host/host';
import { createExtensionPoints, PluginHostContext } from './plugin-host/extensionPoints';
import { registry } from './plugins/registry';
import { confirm, showToast } from './ui';
import { createDexieRepository } from './storage/dexie/dexieRepository';

async function boot(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;
  if (isFramed(window)) {
    root.textContent =
      'This app only runs from its own address: jfkincaid.github.io/workout-logger';
    return;
  }
  const repository = createDexieRepository();
  await seedExercises(repository);
  const core = createCore({
    repository,
    platform: createWebPlatform(),
    clock: systemClock,
    onHandlerError: (error, eventName) => console.error(`Handler for ${eventName} failed`, error),
  });
  watchVisibility(core);
  const backup = createBackupService({
    repository,
    settings: core.settings,
    events: core.events,
    clock: systemClock,
    appVersion,
  });
  const extensions = createExtensionPoints();
  const statuses = await startPlugins(
    {
      repository,
      events: core.events,
      settings: core.settings,
      history: core.history,
      platform: core.platform,
      extensions,
      backup,
      deleteWorkout: (id) => core.workouts.deleteWorkout(id),
      toast: (message, opts) => showToast(message, opts?.durationMs),
      confirm: (opts) =>
        confirm({
          title: opts.title,
          message: opts.message,
          confirmLabel: opts.confirmLabel,
          destructive: opts.danger === true,
        }),
      disabledPlugins: await core.settings.get('disabledPlugins'),
    },
    registry,
  );
  render(
    <CoreContext.Provider value={core}>
      <PluginHostContext.Provider value={{ extensions, statuses }}>
        <App />
      </PluginHostContext.Provider>
    </CoreContext.Provider>,
    root,
  );
}

void boot();

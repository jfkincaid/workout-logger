import { render } from 'preact';
import { App } from './app/App';
import { CoreContext } from './app/coreContext';
import { createCore } from './core';
import { seedExercises } from './core/data/seed';
import { systemClock } from './core/model/time';
import { createWebPlatform } from './platform/web/webPlatform';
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
  render(
    <CoreContext.Provider value={core}>
      <App />
    </CoreContext.Provider>,
    root,
  );
}

void boot();

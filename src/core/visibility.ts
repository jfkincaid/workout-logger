import type { Core } from './index';

/**
 * Tells the rest of the app when it is shown or hidden, by turning the
 * platform's visibility callback into `app.visible` and `app.hidden` events.
 * Returns a function that stops listening.
 */
export function watchVisibility(core: Pick<Core, 'platform' | 'events'>): () => void {
  const { platform, events } = core;
  return platform.onVisibilityChange((visible) => {
    const at = new Date(platform.now()).toISOString();
    void events.emit(visible ? 'app.visible' : 'app.hidden', { at });
  });
}

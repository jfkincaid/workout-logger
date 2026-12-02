import type { JSX } from 'preact';
import { PluginErrorBoundary } from '../../plugin-host/Slot';
import { useExtensionList, usePluginHost } from '../../plugin-host/extensionPoints';

export interface PluginScreenProps {
  pluginId: string;
  screenId: string;
  /** Path text after `#/p/<pluginId>/<screenId>/`. */
  rest: string;
}

/** Shows one screen a plugin registered, at `#/p/<pluginId>/<screenId>/...`. */
export function PluginScreen({ pluginId, screenId, rest }: PluginScreenProps): JSX.Element {
  const { extensions } = usePluginHost();
  const screens = useExtensionList(extensions.screens);
  const entry = screens.find((s) => s.pluginId === pluginId && s.def.id === screenId);
  const ctx = extensions.contexts.get(pluginId);
  if (!entry || !ctx) {
    return (
      <section>
        <h2>Not available</h2>
        <p>This screen is not available. Its plugin may be turned off.</p>
        <a href="#/more">Back to More</a>
      </section>
    );
  }
  const values = rest === '' ? [] : rest.split('/');
  const params: Record<string, string> = {};
  (entry.def.pathParams ?? []).forEach((name, i) => {
    const value = values[i];
    if (value !== undefined) params[name.replace(/^:/, '')] = value;
  });
  const Component = entry.def.component;
  return (
    <section>
      <PluginErrorBoundary ctx={ctx}>
        <Component params={params} ctx={ctx} />
      </PluginErrorBoundary>
    </section>
  );
}

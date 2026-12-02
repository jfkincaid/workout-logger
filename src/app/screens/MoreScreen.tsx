import type { JSX } from 'preact';
import { useExtensionList, usePluginHost } from '../../plugin-host/extensionPoints';
import { layoutTabs, pluginScreenPath, toNavTab } from '../nav';

/** Library, Settings, and plugin screens that have no tab in the bottom bar. */
export function MoreScreen(): JSX.Element {
  const { extensions } = usePluginHost();
  const screens = useExtensionList(extensions.screens);
  const tabs = useExtensionList(extensions.navTabs);
  const { bar } = layoutTabs(tabs.map(toNavTab));
  const inBar = new Set(bar.map((t) => t.path));
  // Screens that need path parts (like an exercise id) can't be opened from a list.
  const extra = screens.filter(
    (s) =>
      (s.def.pathParams ?? []).length === 0 && !inBar.has(pluginScreenPath(s.pluginId, s.def.id)),
  );
  return (
    <section>
      <h2>More</h2>
      <ul class="more-list">
        <li>
          <a href="#/library">Library</a>
        </li>
        <li>
          <a href="#/settings">Settings</a>
        </li>
        {extra.map((s) => (
          <li key={`${s.pluginId}:${s.def.id}`}>
            <a href={`#${pluginScreenPath(s.pluginId, s.def.id)}`}>{s.def.title}</a>
          </li>
        ))}
      </ul>
    </section>
  );
}

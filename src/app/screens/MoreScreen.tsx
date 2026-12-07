import type { JSX } from 'preact';
import { useExtensionList, usePluginHost } from '../../plugin-host/extensionPoints';
import { layoutTabs, pluginScreenPath, toNavTab } from '../nav';

/** Library, Settings, plugin screens that have no tab in the bottom bar, and Help. */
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
          <a class="more-list__row" href="#/library">
            Library<span aria-hidden="true">›</span>
          </a>
        </li>
        <li>
          <a class="more-list__row" href="#/settings">
            Settings<span aria-hidden="true">›</span>
          </a>
        </li>
        {extra.map((s) => (
          <li key={`${s.pluginId}:${s.def.id}`}>
            <a class="more-list__row" href={`#${pluginScreenPath(s.pluginId, s.def.id)}`}>
              {s.def.title}
              <span aria-hidden="true">›</span>
            </a>
          </li>
        ))}
        <li>
          <a class="more-list__row" href="#/help">
            Help<span aria-hidden="true">›</span>
          </a>
        </li>
      </ul>
    </section>
  );
}

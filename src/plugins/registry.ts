import type { Plugin } from '../plugin-api';

export interface RegistryEntry {
  plugin: Plugin;
  /** Built-in plugins may be granted privileged capabilities (docs/plugin-api.md section 5.3). */
  builtIn: boolean;
}

/** Adding a plugin means adding a folder under `src/plugins/` and one line here. Empty until the plugins exist. */
export const registry: RegistryEntry[] = [];

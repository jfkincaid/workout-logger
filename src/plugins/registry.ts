import type { Plugin } from '../plugin-api';
import backup from './backup';
import restTimer from './rest-timer';
import history from './history';
import calendar from './calendar';

export interface RegistryEntry {
  plugin: Plugin;
  /** Built-in plugins may be granted privileged capabilities (docs/plugin-api.md section 5.3). */
  builtIn: boolean;
}

/** Adding a plugin means adding a folder under `src/plugins/` and one line here. */
export const registry: RegistryEntry[] = [
  { plugin: backup, builtIn: true },
  { plugin: restTimer, builtIn: true },
  { plugin: history, builtIn: true },
  { plugin: calendar, builtIn: true },
];

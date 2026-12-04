import type { Plugin, PluginManifest, PluginStore } from '../plugin-api';
import { PLUGIN_API_VERSION } from '../plugin-api';
import type { RegistryEntry } from '../plugins/registry';
import type { Repository } from '../storage/repository';
import {
  consoleLogger,
  createPluginContext,
  createPluginStore,
  isPlainJson,
  type ContextDeps,
} from './context';

export type PluginRepository = Pick<
  Repository,
  | 'getPluginValue'
  | 'setPluginValue'
  | 'deletePluginValue'
  | 'listPluginKeys'
  | 'getPluginMeta'
  | 'setPluginMeta'
  | 'transaction'
>;

export type PluginStatus =
  'active' | 'disabled' | 'needs update' | 'not allowed' | 'failed' | 'broken';

export interface PluginStatusEntry {
  /** The manifest's id, or "" when the manifest is too broken to have one. */
  id: string;
  name: string;
  status: PluginStatus;
  /** Plain words about why, for Settings. */
  detail?: string;
  required: boolean;
}

export interface HostDeps extends ContextDeps {
  repository: PluginRepository;
  /** Ids from `core.disabledPlugins`. */
  disabledPlugins: readonly string[];
}

const ID_FORMAT = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const KNOWN_CAPABILITIES: readonly string[] = ['backup', 'deleteWorkout'];

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Returns a plain-words problem with the manifest, or null when it is fine. */
export function manifestProblem(
  manifest: PluginManifest,
  seen: ReadonlySet<string>,
): string | null {
  const m = manifest as Partial<Record<keyof PluginManifest, unknown>> | null | undefined;
  if (!m || typeof m !== 'object') return 'The plugin has no manifest.';
  if (typeof m.id !== 'string' || !ID_FORMAT.test(m.id))
    return 'The id is missing or not kebab-case.';
  if (seen.has(m.id)) return `Another plugin already uses the id "${m.id}".`;
  if (typeof m.name !== 'string' || m.name.trim() === '') return 'The name is missing.';
  if (typeof m.version !== 'string' || m.version.trim() === '') return 'The version is missing.';
  if (typeof m.apiVersion !== 'number') return 'The API version is missing.';
  if (m.dataVersion !== undefined && !isCount(m.dataVersion)) return 'The data version is invalid.';
  if (m.capabilities !== undefined) {
    if (!Array.isArray(m.capabilities)) return 'The capabilities list is invalid.';
    for (const c of m.capabilities as unknown[]) {
      if (typeof c !== 'string' || !KNOWN_CAPABILITIES.includes(c)) {
        return `Unknown capability "${String(c)}".`;
      }
    }
  }
  return null;
}

/**
 * Runs the data migration steps in order. Writes are held back and saved together with the new
 * version only if every step works, so a failing step leaves the plugin's data as it was.
 */
async function migrate(plugin: Plugin, repo: PluginRepository): Promise<void> {
  const { id } = plugin.manifest;
  const target = plugin.manifest.dataVersion ?? 0;
  const stored = (await repo.getPluginMeta(id))?.dataVersion ?? 0;
  if (stored >= target) return;

  const real = createPluginStore(repo, id);
  const pending = new Map<string, unknown>(); // undefined = deleted
  const held: PluginStore = {
    get: async <T = unknown>(key: string) =>
      (pending.has(key) ? pending.get(key) : await real.get(key)) as T | undefined,
    set: async (key, value) => {
      if (!isPlainJson(value)) throw new Error('Plugin storage only takes plain JSON values.');
      pending.set(key, value);
    },
    delete: async (key) => {
      pending.set(key, undefined);
    },
    keys: async () => {
      const keys = new Set(await real.keys());
      for (const [key, value] of pending) {
        if (value === undefined) keys.delete(key);
        else keys.add(key);
      }
      return [...keys];
    },
  };

  for (let from = stored; from < target; from++) {
    await plugin.migrateData?.(from, from + 1, held);
  }

  await repo.transaction(async () => {
    for (const [key, value] of pending) {
      if (value === undefined) await real.delete(key);
      else await real.set(key, value);
    }
    await repo.setPluginMeta({ pluginId: id, dataVersion: target });
  });
}

/**
 * Starts every plugin in the registry in order (docs/plugin-api.md section 5.3) and says how each
 * one went. One plugin failing never stops the next.
 */
export async function startPlugins(
  deps: HostDeps,
  entries: readonly RegistryEntry[],
): Promise<PluginStatusEntry[]> {
  const results: PluginStatusEntry[] = [];
  const seen = new Set<string>();
  const disabled = new Set(deps.disabledPlugins);

  for (const { plugin, builtIn } of entries) {
    const problem = manifestProblem(plugin.manifest, seen);
    if (problem) {
      const raw = (plugin.manifest ?? {}) as Partial<PluginManifest>;
      results.push({
        id: typeof raw.id === 'string' ? raw.id : '',
        name: typeof raw.name === 'string' && raw.name ? raw.name : 'Unnamed plugin',
        status: 'broken',
        detail: problem,
        required: false,
      });
      continue;
    }
    const { id, name } = plugin.manifest;
    const required = plugin.manifest.required === true;
    seen.add(id);
    const report = (status: PluginStatus, detail?: string): void => {
      results.push({ id, name, status, required, ...(detail ? { detail } : {}) });
    };

    if (!required && disabled.has(id)) {
      report('disabled');
      continue;
    }
    if (plugin.manifest.apiVersion !== PLUGIN_API_VERSION) {
      report('needs update', `Written for plugin API ${plugin.manifest.apiVersion}.`);
      continue;
    }
    const wanted = plugin.manifest.capabilities ?? [];
    if (wanted.length > 0 && !builtIn) {
      report('not allowed', `It asks for ${wanted.join(', ')}, which only built-in plugins get.`);
      continue;
    }

    try {
      await migrate(plugin, deps.repository);
    } catch (error) {
      (deps.log ?? consoleLogger).error(id, 'Data migration failed', error);
      report('failed', 'Its saved data could not be updated, so it was left alone.');
      continue;
    }

    const built = createPluginContext(deps, plugin, wanted);
    try {
      await plugin.activate(built.ctx);
      report('active');
    } catch (error) {
      built.dispose();
      (deps.log ?? consoleLogger).error(id, 'activate failed', error);
      try {
        deps.toast(`${name} failed to start`);
      } catch {
        // A broken toast must not stop the next plugin.
      }
      report('failed', 'It threw an error while starting.');
    }
  }
  return results;
}

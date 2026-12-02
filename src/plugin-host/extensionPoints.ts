import type {
  Disposer,
  PluginContext,
  ExportFormatDef,
  NavTabDef,
  ScreenDef,
  SettingDef,
  SlotName,
  SlotProps,
} from '../plugin-api';
import { createContext, type ComponentType } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { PluginStatusEntry } from './host';

export interface Registered<T> {
  pluginId: string;
  def: T;
}

export interface SlotDef {
  slot: SlotName;
  component: ComponentType<SlotProps>;
  order: number;
}

/** A list that plugins add to (each add returns a remover) and screens can watch. */
export class ExtensionList<T> {
  private items: Registered<T>[] = [];
  private readonly listeners = new Set<() => void>();

  add(pluginId: string, def: T): Disposer {
    const entry: Registered<T> = { pluginId, def };
    this.items = [...this.items, entry];
    this.changed();
    return () => {
      if (!this.items.includes(entry)) return;
      this.items = this.items.filter((e) => e !== entry);
      this.changed();
    };
  }

  list(): readonly Registered<T>[] {
    return this.items;
  }

  /** Calls `cb` whenever the list changes. Returns a function that stops listening. */
  subscribe(cb: () => void): Disposer {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private changed(): void {
    for (const cb of [...this.listeners]) {
      try {
        cb();
      } catch {
        // A broken watcher must not stop the others.
      }
    }
  }
}

/** Everything plugins have registered. The app's screens read these lists. */
export interface ExtensionPoints {
  screens: ExtensionList<ScreenDef>;
  navTabs: ExtensionList<NavTabDef>;
  slots: ExtensionList<SlotDef>;
  exportFormats: ExtensionList<ExportFormatDef>;
  settings: ExtensionList<SettingDef>;
  /** The context each running plugin was given, so screens and slots can hand it back to the plugin's components. */
  contexts: Map<string, PluginContext>;
}

export function createExtensionPoints(): ExtensionPoints {
  return {
    screens: new ExtensionList(),
    navTabs: new ExtensionList(),
    slots: new ExtensionList(),
    exportFormats: new ExtensionList(),
    settings: new ExtensionList(),
    contexts: new Map(),
  };
}

/** Slot components for one slot, lowest order first (ties keep registration order). */
export function slotsFor(points: ExtensionPoints, slot: SlotName): Registered<SlotDef>[] {
  return points.slots
    .list()
    .filter((e) => e.def.slot === slot)
    .sort((a, b) => a.def.order - b.def.order);
}

/** What the screens need from the plugin host: what plugins registered, and how each one started. */
export interface PluginHostValue {
  extensions: ExtensionPoints;
  statuses: readonly PluginStatusEntry[];
}

const emptyHost: PluginHostValue = { extensions: createExtensionPoints(), statuses: [] };

/** Set in main.tsx. Without a provider (as in most tests) there are simply no plugins. */
export const PluginHostContext = createContext<PluginHostValue>(emptyHost);

export function usePluginHost(): PluginHostValue {
  return useContext(PluginHostContext);
}

/** Entries of an extension list; the screen redraws when plugins add or remove them. */
export function useExtensionList<T>(list: ExtensionList<T>): readonly Registered<T>[] {
  const [, setVersion] = useState(0);
  useEffect(() => list.subscribe(() => setVersion((v) => v + 1)), [list]);
  return list.list();
}

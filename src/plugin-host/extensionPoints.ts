import type {
  Disposer,
  ExportFormatDef,
  NavTabDef,
  ScreenDef,
  SettingDef,
  SlotName,
  SlotProps,
} from '../plugin-api';
import type { ComponentType } from 'preact';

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
}

export function createExtensionPoints(): ExtensionPoints {
  return {
    screens: new ExtensionList(),
    navTabs: new ExtensionList(),
    slots: new ExtensionList(),
    exportFormats: new ExtensionList(),
    settings: new ExtensionList(),
  };
}

/** Slot components for one slot, lowest order first (ties keep registration order). */
export function slotsFor(points: ExtensionPoints, slot: SlotName): Registered<SlotDef>[] {
  return points.slots
    .list()
    .filter((e) => e.def.slot === slot)
    .sort((a, b) => a.def.order - b.def.order);
}

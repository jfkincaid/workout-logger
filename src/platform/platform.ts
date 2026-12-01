export type PersistentStorageResult = 'granted' | 'denied' | 'unsupported';

export type ShareOrDownloadResult = 'shared' | 'downloaded' | 'cancelled';

/**
 * Everything the app needs from the device. It contains everything plugins are
 * allowed to see (`PluginPlatform`, plugin-api section 5.1) plus a few
 * core-only extras. The plugin API types arrive in task 20; until then the
 * first five members below are written out here, with the same shapes.
 * The web version lives in `web/webPlatform.ts`.
 */
export interface Platform {
  /** Milliseconds since epoch. Use this, not Date.now(), so tests can fake it. */
  now(): number;
  /** Plays a short beep, only while the app is visible. */
  playChime(): Promise<void>;
  /** No-op on the web today. */
  haptic(kind: 'light' | 'success'): void;
  isVisible(): boolean;
  shareOrDownload(file: { name: string; blob: Blob }): Promise<ShareOrDownloadResult>;

  /** Ask the browser to keep our data when storage runs low. Never throws. */
  requestPersistentStorage(): Promise<PersistentStorageResult>;
  /** True when the browser has promised to keep our data. False if unknown. */
  isPersisted(): Promise<boolean>;
  /** True when running from the home screen icon rather than a browser tab. */
  isStandalone(): boolean;
  /** Keep the screen on (or let it sleep again). Fails quietly where unsupported. */
  setKeepAwake(on: boolean): Promise<void>;
  /** Calls `cb` when the app is shown or hidden. Returns a function that stops listening. */
  onVisibilityChange(cb: (visible: boolean) => void): () => void;
}

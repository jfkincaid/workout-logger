import { describe, expect, it, vi } from 'vitest';
import { createWebPlatform, type WebEnv } from './webPlatform';

type NavOverrides = Record<string, unknown>;

function makeEnv(nav: NavOverrides = {}, opts: { standaloneMedia?: boolean } = {}): WebEnv {
  return {
    document,
    navigator: nav as unknown as WebEnv['navigator'],
    matchMedia: () => ({ matches: opts.standaloneMedia ?? false }),
    AudioContext: undefined,
    now: () => 1234,
  };
}

const file = () => ({ name: 'backup.json', blob: new Blob(['{}'], { type: 'application/json' }) });

describe('shareOrDownload', () => {
  it('shares when the browser allows sharing files', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const p = createWebPlatform(makeEnv({ share, canShare: () => true }));
    expect(await p.shareOrDownload(file())).toBe('shared');
    expect(share).toHaveBeenCalledOnce();
  });

  it('reports cancelled when the person closes the share sheet', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('no', 'AbortError'));
    const p = createWebPlatform(makeEnv({ share, canShare: () => true }));
    expect(await p.shareOrDownload(file())).toBe('cancelled');
  });

  it('downloads when canShare says no', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const share = vi.fn();
    const p = createWebPlatform(makeEnv({ share, canShare: () => false }));
    expect(await p.shareOrDownload(file())).toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledOnce();
    click.mockRestore();
  });

  it('downloads when sharing is not available at all', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const p = createWebPlatform(makeEnv({}));
    expect(await p.shareOrDownload(file())).toBe('downloaded');
    click.mockRestore();
  });

  it('downloads when sharing fails for another reason', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const share = vi.fn().mockRejectedValue(new Error('boom'));
    const p = createWebPlatform(makeEnv({ share, canShare: () => true }));
    expect(await p.shareOrDownload(file())).toBe('downloaded');
    click.mockRestore();
  });
});

describe('unsupported APIs fail quietly', () => {
  const bare = () => createWebPlatform(makeEnv({}));

  it('persistent storage', async () => {
    expect(await bare().requestPersistentStorage()).toBe('unsupported');
    expect(await bare().isPersisted()).toBe(false);
  });

  it('wake lock', async () => {
    await expect(bare().setKeepAwake(true)).resolves.toBeUndefined();
    await expect(bare().setKeepAwake(false)).resolves.toBeUndefined();
  });

  it('chime without audio, and haptics', async () => {
    const p = bare();
    await expect(p.playChime()).resolves.toBeUndefined();
    expect(() => p.haptic('light')).not.toThrow();
  });

  it('storage that throws counts as unsupported', async () => {
    const p = createWebPlatform(
      makeEnv({
        storage: {
          persist: () => Promise.reject(new Error('x')),
          persisted: () => Promise.reject(new Error('x')),
        },
      }),
    );
    expect(await p.requestPersistentStorage()).toBe('unsupported');
    expect(await p.isPersisted()).toBe(false);
  });

  it('a refused wake lock is ignored', async () => {
    const p = createWebPlatform(
      makeEnv({ wakeLock: { request: () => Promise.reject(new Error('no')) } }),
    );
    await expect(p.setKeepAwake(true)).resolves.toBeUndefined();
  });
});

describe('persistent storage', () => {
  it('maps the answer', async () => {
    const yes = createWebPlatform(
      makeEnv({ storage: { persist: async () => true, persisted: async () => true } }),
    );
    expect(await yes.requestPersistentStorage()).toBe('granted');
    expect(await yes.isPersisted()).toBe(true);
    const no = createWebPlatform(makeEnv({ storage: { persist: async () => false } }));
    expect(await no.requestPersistentStorage()).toBe('denied');
  });
});

describe('isStandalone', () => {
  it('is true from the media query', () => {
    expect(createWebPlatform(makeEnv({}, { standaloneMedia: true })).isStandalone()).toBe(true);
  });
  it('is true from navigator.standalone (older iOS)', () => {
    expect(createWebPlatform(makeEnv({ standalone: true })).isStandalone()).toBe(true);
  });
  it('is false in a normal browser tab', () => {
    expect(createWebPlatform(makeEnv({ standalone: false })).isStandalone()).toBe(false);
  });
});

describe('wake lock and visibility', () => {
  it('takes and releases the lock', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    const p = createWebPlatform(makeEnv({ wakeLock: { request } }));
    await p.setKeepAwake(true);
    expect(request).toHaveBeenCalledWith('screen');
    await p.setKeepAwake(false);
    expect(release).toHaveBeenCalledOnce();
  });

  it('tells listeners when the app is shown or hidden, and stops when asked', () => {
    const p = createWebPlatform(makeEnv({}));
    const cb = vi.fn();
    const stop = p.onVisibilityChange(cb);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cb).toHaveBeenCalledWith(p.isVisible());
    stop();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cb).toHaveBeenCalledOnce();
  });

  it('now() comes from the environment', () => {
    expect(createWebPlatform(makeEnv({})).now()).toBe(1234);
  });
});

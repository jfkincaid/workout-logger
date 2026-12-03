import type { Platform } from '../platform';

/** The small slice of the browser we use, so tests can hand in fakes. */
export interface WebEnv {
  document: Document;
  navigator: Navigator & { standalone?: boolean };
  matchMedia: (query: string) => { matches: boolean };
  AudioContext?: typeof AudioContext;
  now: () => number;
}

type WakeLockSentinelLike = { release(): Promise<void> };
type WakeLockLike = { request(type: 'screen'): Promise<WakeLockSentinelLike> };

function defaultEnv(): WebEnv {
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return {
    document,
    navigator,
    matchMedia: (q) => window.matchMedia(q),
    AudioContext: w.AudioContext ?? w.webkitAudioContext,
    now: () => Date.now(),
  };
}

export function createWebPlatform(env: WebEnv = defaultEnv()): Platform {
  const { document: doc, navigator: nav } = env;
  let audio: AudioContext | null = null;
  let sentinel: WakeLockSentinelLike | null = null;
  let keepAwakeWanted = false;

  const isVisible = (): boolean => doc.visibilityState === 'visible';

  // iOS only lets audio start from a tap, and it pauses audio again when the phone locks or
  // the app is left. So every tap checks the audio is running and wakes it if not.
  function unlockAudio(): void {
    if (!env.AudioContext) return;
    try {
      audio ??= new env.AudioContext();
      if (audio.state === 'running') return;
      void audio.resume().catch(() => undefined);
      // A silent blip inside the tap is what iOS counts as "playing from a tap".
      const blip = audio.createBufferSource();
      blip.buffer = audio.createBuffer(1, 1, 22050);
      blip.connect(audio.destination);
      blip.start(0);
    } catch {
      audio = null;
    }
  }
  for (const e of ['pointerdown', 'touchend', 'click'] as const) {
    doc.addEventListener(e, unlockAudio);
  }

  function wakeLock(): WakeLockLike | undefined {
    return (nav as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
  }

  async function acquireWakeLock(): Promise<void> {
    const lock = wakeLock();
    if (!lock || sentinel) return;
    try {
      sentinel = await lock.request('screen');
    } catch {
      sentinel = null; // refused (low battery, hidden page): stay quiet
    }
  }

  // The browser drops the lock when the app is hidden; take it back on return.
  doc.addEventListener('visibilitychange', () => {
    if (!isVisible()) sentinel = null;
    else if (keepAwakeWanted) void acquireWakeLock();
  });

  function download(file: { name: string; blob: Blob }): void {
    const url = URL.createObjectURL(file.blob);
    const a = doc.createElement('a');
    a.href = url;
    a.download = file.name;
    doc.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return {
    now: env.now,
    isVisible,
    haptic: () => undefined,

    async playChime() {
      if (!isVisible() || !audio) return;
      try {
        // A paused iPhone audio engine can leave resume() waiting forever; don't wait long.
        await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 300))]);
        const start = audio.currentTime;
        // Two rising beeps, loud enough to hear over a gym.
        for (const [i, freq] of [880, 1175].entries()) {
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          const t = start + i * 0.25;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.6, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
          osc.connect(gain);
          gain.connect(audio.destination);
          osc.start(t);
          osc.stop(t + 0.4);
        }
      } catch {
        // no sound is better than an error
      }
    },

    async shareOrDownload(file) {
      const f = new File([file.blob], file.name, { type: file.blob.type });
      const data = { files: [f] };
      if (
        typeof nav.share === 'function' &&
        typeof nav.canShare === 'function' &&
        nav.canShare(data)
      ) {
        try {
          await nav.share(data);
          return 'shared';
        } catch (err) {
          if ((err as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
          // any other share failure: fall through to a download
        }
      }
      download(file);
      return 'downloaded';
    },

    async requestPersistentStorage() {
      if (typeof nav.storage?.persist !== 'function') return 'unsupported';
      try {
        return (await nav.storage.persist()) ? 'granted' : 'denied';
      } catch {
        return 'unsupported';
      }
    },

    async isPersisted() {
      if (typeof nav.storage?.persisted !== 'function') return false;
      try {
        return await nav.storage.persisted();
      } catch {
        return false;
      }
    },

    isStandalone() {
      return nav.standalone === true || env.matchMedia('(display-mode: standalone)').matches;
    },

    async setKeepAwake(on) {
      keepAwakeWanted = on;
      if (on) {
        if (isVisible()) await acquireWakeLock();
        return;
      }
      const s = sentinel;
      sentinel = null;
      try {
        await s?.release();
      } catch {
        // already released
      }
    },

    onVisibilityChange(cb) {
      const handler = (): void => cb(isVisible());
      doc.addEventListener('visibilitychange', handler);
      return () => doc.removeEventListener('visibilitychange', handler);
    },
  };
}
